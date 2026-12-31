#!/usr/bin/env python3
"""Mayday hub backend: feed proxy (allowlisted), status, OSINT job runner. Stdlib only, binds localhost."""
import json, os, re, shutil, socket, subprocess, threading, time, uuid, urllib.request, urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORT = 8090
ALLOWED = {"api.adsb.lol", "opendata.adsb.fi", "opensky-network.org", "services.swpc.noaa.gov", "celestrak.org",
           "aviationweather.gov", "geocoding-api.open-meteo.com", "api.adsbdb.com",
           # Fire Control 3.0 tabs (METOC, INTSUM, INT photos) - same list as the Android app's MainActivity.ALLOWED
           "api.open-meteo.com", "earthquake.usgs.gov", "www.gdacs.org", "environment.data.gov.uk",
           "feeds.bbci.co.uk", "www.gov.uk", "api.planespotters.net", "t.plnspttrs.net",
           "airport-data.com", "image.airport-data.com"}


class _AllowedRedirects(urllib.request.HTTPRedirectHandler):
    """Follow redirects only while they stay on allow-listed https hosts."""
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        pu = urllib.parse.urlparse(newurl)
        if pu.scheme != "https" or (pu.hostname or "").lower() not in ALLOWED:
            raise urllib.error.HTTPError(newurl, 403, "redirect to a host that is not allowed", headers, fp)
        return super().redirect_request(req, fp, code, msg, headers, newurl)


FEED = urllib.request.build_opener(_AllowedRedirects)
CACHE = {}          # url -> (ts, code, ctype, body)
CACHE_TTL = 3.0
VENV = "/opt/osint/bin"
JOBS = {}           # id -> dict
JOB_LOCK = threading.Semaphore(1)   # one heavy job at a time (1.5GB RAM)

DOMAIN = re.compile(r"^(?=.{1,253}$)([a-zA-Z0-9_]([a-zA-Z0-9_-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,63}$")
IPRE = re.compile(r"^[0-9a-fA-F:.]{3,45}$")
USER = re.compile(r"^[A-Za-z0-9_.\-]{1,40}$")

def is_domain(s): return bool(DOMAIN.match(s))
def is_ip(s):
    import ipaddress
    try: ipaddress.ip_address(s); return True
    except ValueError: return False
def is_public_ip(s):
    import ipaddress
    try: return ipaddress.ip_address(s).is_global
    except ValueError: return False

def http_get(url, timeout=20):
    req = urllib.request.Request(url, headers={"User-Agent": "MaydayHub/1.0"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read().decode("utf-8", "replace")

# ---- OSINT tools: each returns argv list or a callable producing text
def t_whois(x):
    if not (is_domain(x) or is_ip(x)): raise ValueError("enter a domain or IP")
    return ["whois", x], 40
def t_dig(x):
    if not is_domain(x): raise ValueError("enter a domain")
    def run():
        out = []
        for rt in ("A", "AAAA", "MX", "NS", "TXT", "CAA", "SOA"):
            r = subprocess.run(["dig", "+short", "+time=3", "+tries=1", rt, x], capture_output=True, text=True, timeout=15)
            out.append(f"== {rt} ==\n{r.stdout.strip() or '(none)'}\n")
        return "\n".join(out)
    return run, 60
def t_rdns(x):
    if not is_ip(x): raise ValueError("enter an IP")
    return ["dig", "+short", "-x", x], 15
def t_ipgeo(x):
    if not (is_ip(x) or is_domain(x)): raise ValueError("enter an IP or domain")
    def run():
        if is_domain(x):
            x2 = socket.gethostbyname(x)
        else: x2 = x
        d = json.loads(http_get("https://ipwho.is/" + urllib.parse.quote(x2)))
        keys = ["ip", "success", "type", "continent", "country", "region", "city", "postal", "latitude", "longitude", "timezone"]
        out = [f"{k}: {d.get(k)}" for k in keys if k in d]
        for k in ("connection", ):
            for kk, vv in (d.get(k) or {}).items(): out.append(f"{kk}: {vv}")
        return "\n".join(out)
    return run, 30
def t_headers(x):
    if not is_domain(x): raise ValueError("enter a domain")
    return ["curl", "-sIL", "--max-time", "15", "--max-redirs", "5", "https://" + x], 25
def t_subdomains(x):
    if not is_domain(x): raise ValueError("enter a domain")
    def run():
        d = json.loads(http_get("https://crt.sh/?output=json&q=" + urllib.parse.quote("%." + x), timeout=60))
        names = set()
        for row in d:
            for n in row.get("name_value", "").split("\n"):
                names.add(n.strip().lower())
        return f"{len(names)} names from certificate transparency (crt.sh):\n" + "\n".join(sorted(names))
    return run, 90
def t_sherlock(x):
    if not USER.match(x): raise ValueError("username: letters, digits, . _ - only")
    return [VENV + "/sherlock", "--print-found", "--timeout", "10", "--no-color", x], 240
def t_harvester(x):
    if not is_domain(x): raise ValueError("enter a domain")
    return [VENV + "/theHarvester", "-d", x, "-b", "crtsh,hackertarget,rapiddns,otx,urlscan,duckduckgo", "-l", "100"], 300
TOOLS = {"whois": t_whois, "dig": t_dig, "rdns": t_rdns, "ipgeo": t_ipgeo, "headers": t_headers, "subdomains": t_subdomains,
         "sherlock": t_sherlock, "harvester": t_harvester}
HEAVY = {"sherlock", "harvester"}

def run_job(jid, tool, target):
    j = JOBS[jid]
    try:
        spec, tmo = TOOLS[tool](target)
        if tool in HEAVY:
            j["out"] = "queued...\n"
            JOB_LOCK.acquire()
        try:
            j["out"] = ""
            if callable(spec):
                j["out"] = spec()
            else:
                p = subprocess.Popen(spec, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, cwd="/tmp",
                                     preexec_fn=lambda: os.nice(10))
                j["pid"] = p.pid
                def killer():
                    time.sleep(tmo)
                    if p.poll() is None: p.kill(); j["out"] += "\n[timed out]\n"
                threading.Thread(target=killer, daemon=True).start()
                for line in p.stdout:
                    j["out"] += line
                    if len(j["out"]) > 400000: p.kill(); break
                p.wait()
        finally:
            if tool in HEAVY: JOB_LOCK.release()
        if not j["out"].strip(): j["out"] = "(no output)"
    except Exception as e:
        j["out"] = (j.get("out") or "") + f"\nERROR: {e}"
    j["done"] = True

# ---- status
def read(p):
    with open(p) as f: return f.read()
def status():
    mi = {l.split(":")[0]: int(l.split()[1]) for l in read("/proc/meminfo").splitlines()}
    up = float(read("/proc/uptime").split()[0])
    load = read("/proc/loadavg").split()[:3]
    du = shutil.disk_usage("/")
    cpu = {}
    def snap():
        v = list(map(int, read("/proc/stat").splitlines()[0].split()[1:]))
        return sum(v), v[3] + v[4]
    t1, i1 = snap(); time.sleep(0.25); t2, i2 = snap()
    cpu_pct = 100.0 * (1 - (i2 - i1) / max(1, t2 - t1))
    svcs = {}
    for s in ("caddy", "ttyd", "mayday-hub", "fail2ban", "ufw", "ssh", "wg-quick@wg0"):
        r = subprocess.run(["systemctl", "is-active", s], capture_output=True, text=True)
        svcs[s] = r.stdout.strip()
    top = subprocess.run("ps -eo comm,rss --sort=-rss | head -8", shell=True, capture_output=True, text=True).stdout.strip().splitlines()[1:]
    wg = subprocess.run(["wg", "show", "wg0", "latest-handshakes"], capture_output=True, text=True).stdout.strip().splitlines()
    net = {}
    for l in read("/proc/net/dev").splitlines()[2:]:
        n, r = l.split(":"); r = r.split()
        if n.strip() in ("lo",): continue
        net[n.strip()] = {"rx": int(r[0]), "tx": int(r[8])}
    return {"time": time.time(), "uptime": up, "load": load, "cpu": cpu_pct, "cores": os.cpu_count(),
            "mem": {"total": mi["MemTotal"] * 1024, "avail": mi["MemAvailable"] * 1024},
            "swap": {"total": mi.get("SwapTotal", 0) * 1024, "free": mi.get("SwapFree", 0) * 1024},
            "disk": {"total": du.total, "used": du.used}, "services": svcs, "net": net,
            "top": [{"name": x.split()[0], "rss": int(x.split()[1]) * 1024} for x in top],
            "wg_peers": len(wg), "hostname": socket.gethostname()}

class H(BaseHTTPRequestHandler):
    server_version = "MaydayHub"
    def log_message(self, *a): pass
    def send(self, code, body, ctype="application/json"):
        if isinstance(body, (dict, list)): body = json.dumps(body)
        if isinstance(body, str): body = body.encode()
        self.send_response(code); self.send_header("Content-Type", ctype); self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store"); self.end_headers(); self.wfile.write(body)
    def do_GET(self):
        u = urllib.parse.urlparse(self.path); q = urllib.parse.parse_qs(u.query)
        try:
            if u.path == "/proxy":
                url = (q.get("u") or [""])[0]; pu = urllib.parse.urlparse(url)
                if pu.scheme != "https" or (pu.hostname or "").lower() not in ALLOWED:
                    return self.send(403, "host not allowed", "text/plain")
                now = time.time(); c = CACHE.get(url)
                if c and now - c[0] < CACHE_TTL: return self.send(c[1], c[3], c[2])
                req = urllib.request.Request(url, headers={"User-Agent": "MaydayHub-SkyFire/1.0"})
                try:
                    with FEED.open(req, timeout=20) as r:
                        code, ct, body = r.status, (r.headers.get_content_type() or "application/json"), r.read(8_000_000)
                except urllib.error.HTTPError as e:
                    code, ct, body = e.code, "text/plain", str(e).encode()
                if code == 200:
                    CACHE[url] = (now, code, ct, body)
                    if len(CACHE) > 200:
                        for k in sorted(CACHE, key=lambda k: CACHE[k][0])[:100]: CACHE.pop(k, None)
                return self.send(code, body, ct)
            if u.path == "/api/status": return self.send(200, status())
            if u.path.startswith("/api/osint/job/"):
                j = JOBS.get(u.path.rsplit("/", 1)[1])
                return self.send(200, {"out": j["out"], "done": j["done"]}) if j else self.send(404, {"error": "no such job"})
            if u.path == "/api/osint/tools": return self.send(200, {"tools": list(TOOLS)})
            return self.send(404, {"error": "not found"})
        except Exception as e:
            return self.send(502, {"error": str(e)})
    def do_POST(self):
        if self.path != "/api/osint/run": return self.send(404, {"error": "not found"})
        try:
            n = int(self.headers.get("Content-Length") or 0)
            d = json.loads(self.rfile.read(min(n, 4096)) or b"{}")
            tool, target = str(d.get("tool", "")), str(d.get("target", "")).strip().lower() if d.get("tool") != "sherlock" else str(d.get("target", "")).strip()
            if tool not in TOOLS: return self.send(400, {"error": "unknown tool"})
            TOOLS[tool](target)   # validate now
            if tool in ("whois", "ipgeo", "rdns") and is_ip(target) and not is_public_ip(target):
                return self.send(400, {"error": "private/reserved IP"})
            if sum(1 for j in JOBS.values() if not j["done"]) >= 4: return self.send(429, {"error": "too many jobs running"})
            jid = uuid.uuid4().hex[:12]
            JOBS[jid] = {"out": "starting...\n", "done": False, "t": time.time()}
            for k in [k for k, j in JOBS.items() if j["done"] and time.time() - j["t"] > 3600]: JOBS.pop(k, None)
            threading.Thread(target=run_job, args=(jid, tool, target), daemon=True).start()
            return self.send(200, {"id": jid})
        except ValueError as e:
            return self.send(400, {"error": str(e)})
        except Exception as e:
            return self.send(500, {"error": str(e)})

if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", PORT), H).serve_forever()
