/* Fire Control MOBILE - the desktop Fire Control tab set on a phone.
   01 PPI  02 FIRE CONTROL  03 RAP  04 ALARMS  05 MIL AIR  06 INT  07 ACM  08 METOC  09 SPACE  10 INTSUM  11 RMP
   12 COMMS  13 CIS  14 SENSORS  15 SOP / CONFIG
   PPI, FIRE CONTROL and SPACE use the scope + slide-up panel (mobile.js); the rest are full-screen pages here. */
(function () {
  "use strict";
  const $ = s => document.querySelector(s);
  const API = window.__fc, M = window.__m, esc = M.esc, prefs = M.prefs;
  const VERSION = "Mobile 3.1";
  const TABS = [["PPI", "PPI"], ["EXERCISE", "FIRE CONTROL"], ["RAP", "RAP"], ["ALARMS", "ALARMS"], ["MILAIR", "MIL AIR"], ["INT", "INT"],
    ["ACM", "ACM"], ["METOC", "METOC"], ["SPACE", "SPACE"], ["INTSUM", "INTSUM"], ["RMP", "RMP"], ["COMMS", "COMMS"], ["CIS", "CIS"],
    ["SENSORS", "SENSORS"], ["CONFIG", "SOP / CONFIG"]];
  const TITLE = Object.fromEntries(TABS);
  const SCOPE_TABS = new Set(["PPI", "EXERCISE", "SPACE"]);
  const DEFAULT_TYPE_WATCH = ["A400", "C17", "C130", "C30J", "A124", "A225", "B52", "B1", "B2", "F35", "EUFI", "F15", "F16", "F18", "F22", "K35R",
    "KC2", "E3TF", "E3CF", "E6", "R135", "P8", "U2", "Q4", "H47", "H64", "H60", "V22", "A388", "B748", "AN12", "AN26", "IL76", "C5M", "A3ST",
    "A337", "BLCF", "HAWK", "TEX2"];
  const DEFAULT_RADIO = [
    { name: "LiveATC.net", url: "https://www.liveatc.net/", notes: "ATC audio feeds worldwide. Check coverage and the provider terms." },
    { name: "WebSDR directory", url: "http://websdr.org/", notes: "Browser-tuned shortwave/VHF receivers." },
    { name: "Receiverbook (OpenWebRX)", url: "https://www.receiverbook.de/", notes: "Directory of OpenWebRX receivers; many cover the airband." },
    { name: "KiwiSDR map", url: "http://rx.linkfanel.net/", notes: "HF receivers worldwide (0-30 MHz): HFGCS, VOLMET, Shanwick." },
  ];
  const RSS = ["https://feeds.bbci.co.uk/news/england/rss.xml", "https://feeds.bbci.co.uk/news/uk/rss.xml",
    "https://www.gov.uk/government/organisations/ministry-of-defence.atom"];
  for (const [k, v] of Object.entries({ alertWatch: true, alertFeed: true, sound: false, ships: true, airspace: true }))
    if (prefs[k] === undefined) prefs[k] = v;
  if (!prefs.typeWatch) prefs.typeWatch = DEFAULT_TYPE_WATCH.slice();
  if (!prefs.radio) prefs.radio = DEFAULT_RADIO.slice();
  M.savePrefs();
  opts.airspace = prefs.airspace; opts.ships = prefs.ships;

  /* ================================================================ layout: tab strip + page area */
  const css = document.createElement("style");
  css.textContent = `
  main{position:relative}
  #page{position:absolute;inset:0;overflow:auto;background:var(--bg);display:none;padding:8px 10px 70px;z-index:5;-webkit-overflow-scrolling:touch}
  body.pagemode #page{display:block} body.pagemode #fab{display:none}
  .tabs{overflow-x:auto;flex-wrap:nowrap;scrollbar-width:none} .tabs::-webkit-scrollbar{display:none}
  .tab{flex:none!important;white-space:nowrap;padding:7px 10px!important}
  .ph{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:2px 0 6px}
  .ph b{font-size:15px;color:var(--amber);letter-spacing:.05em} .ph small{color:var(--dim);font-size:10px;flex-basis:100%}
  .ph .sp{flex:1}
  .pg table{margin-bottom:8px} .pg td{white-space:normal} .pg td.nw{white-space:nowrap}
  .chips{display:flex;gap:4px;overflow-x:auto;margin:4px 0 6px;scrollbar-width:none} .chips button{flex:none;padding:6px 9px}
  .chips button.on{background:var(--line2);border-color:var(--cyan);color:#fff}
  .pg tr[data-k]{cursor:pointer}
  .kv{display:grid;grid-template-columns:auto 1fr;gap:2px 12px;font-size:12px;margin:4px 0}
  .kv .k{color:var(--dim)} .kv .v{color:#fff}
  .photo{width:100%;max-height:220px;object-fit:cover;border:1px solid var(--line);background:#000;margin:6px 0 2px}
  .credit{font-size:9px;color:var(--dim)}
  .lvl-FLASH{color:#ff4d4d;font-weight:700} .lvl-IMMEDIATE{color:#ff9a3d;font-weight:700} .lvl-PRIORITY{color:var(--amber)} .lvl-ROUTINE{color:var(--txt2)}
  .pg textarea{width:100%;min-height:70px;background:#08111b;border:1px solid var(--line2);color:#fff;font:inherit;font-size:12px;padding:8px}
  .pg input[type=password],.pg input[type=number]{flex:1;min-width:0;background:#08111b;border:1px solid var(--line2);color:#fff;font:inherit;font-size:14px;padding:8px}
  .note{font-size:10px;color:var(--faint);margin:4px 0 10px;line-height:1.4}
  .wxnow{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;margin:6px 0}
  .wxnow div{background:var(--panel);border:1px solid var(--line);padding:6px;text-align:center}
  .wxnow b{display:block;font-size:16px;color:#fff} .wxnow span{font-size:9px;color:var(--txt2)}`;
  document.head.appendChild(css);
  const tabbar = $("#tabbar");
  tabbar.innerHTML = TABS.map(([k, t], i) => `<div class="tab${k === TAB ? " on" : ""}" data-tab="${k}">${String(i + 1).padStart(2, "0")} ${t}</div>`).join("");
  const page = document.createElement("div"); page.id = "page"; page.className = "pg";
  $("main").appendChild(page);

  window.__gotoTab = function (key) {
    const tb = tabbar.querySelector(`[data-tab="${key}"]`);
    if (tb) { tb.click(); tb.scrollIntoView({ inline: "center", block: "nearest" }); }
  };
  function hook(hx) {
    window.__gotoTab("PPI");
    setTimeout(() => { if (tracks.has(hx)) { selected = hx; renderSide(); M.setSheet("peek"); } }, 30);
  }
  const openUrl = u => { location.href = u; };
  let lastHx = null;
  setInterval(() => { if (selected && tracks.has(selected) && !tracks.get(selected).ex) lastHx = selected; }, 500);

  /* ================================================================ helpers */
  const ago = t => !t ? "never" : (s => s < 60 ? s + "s ago" : s < 3600 ? Math.round(s / 60) + "m ago" : Math.round(s / 3600) + "h ago")(Math.round((Date.now() - t) / 1000));
  const zt = d => String(d.getUTCHours()).padStart(2, "0") + String(d.getUTCMinutes()).padStart(2, "0") + String(d.getUTCSeconds()).padStart(2, "0") + "Z";
  const fl = (al, gnd) => gnd ? "GND" : al == null ? "---" : "F" + String(Math.round(al / 100)).padStart(3, "0");
  const b3 = b => b == null ? "" : String(Math.round(b) % 360).padStart(3, "0");
  const head = (title, sub, btns) => `<div class="ph"><b>${title}</b><span class="sp"></span>${btns || ""}<small>${sub || ""}</small></div>`;
  const table = (cols, body, id) => `<table><thead><tr>${cols.map(c => `<th>${c}</th>`).join("")}</tr></thead><tbody${id ? ` id="${id}"` : ""}>${body}</tbody></table>`;
  const empty = (n, msg) => `<tr><td colspan="${n}" style="color:var(--dim)">${msg}</td></tr>`;
  function feed(name) { const f = API.feeds; if (!f[name]) f[name] = { n: name, ok: null, c: 0, e: "" }; return f[name]; }
  async function tracked(name, fn) {
    const f = feed(name);
    try { const r = await fn(); Object.assign(f, { ok: true, e: "", at: Date.now() }); return r; }
    catch (e) { Object.assign(f, { ok: false, e: String(e.message || e).slice(0, 40) }); throw e; }
  }
  const D = {};   // per-page data: { data, at, err, busy }
  async function load(key, fn, ttl, force) {
    const s = D[key] || (D[key] = { data: null, at: 0, err: "", busy: false });
    if (s.busy || (!force && s.data && Date.now() - s.at < ttl)) return s;
    s.busy = true; if (TAB === key) render();
    try { s.data = await fn(); s.at = Date.now(); s.err = ""; } catch (e) { s.err = String(e.message || e); }
    s.busy = false; if (TAB === key) render();
    return s;
  }
  const status = s => !s ? "" : s.busy ? "UPDATING…" : s.err ? `<span style="color:var(--red)">${esc(s.err)}</span>` : "Updated " + ago(s.at);
  function xml(text) { return new DOMParser().parseFromString(text, "text/xml"); }
  function rssItems(text, src) {
    const doc = xml(text), out = [];
    doc.querySelectorAll("item, entry").forEach(it => {
      const g = sel => { const n = it.querySelector(sel); return n ? n.textContent.trim() : ""; };
      const linkEl = it.querySelector("link"); const link = linkEl ? (linkEl.getAttribute("href") || linkEl.textContent.trim()) : "";
      out.push({ title: g("title"), link, when: new Date(g("pubDate") || g("updated") || g("published") || 0), src,
        level: (it.getElementsByTagName("gdacs:alertlevel")[0] || {}).textContent || "", country: (it.getElementsByTagName("gdacs:country")[0] || {}).textContent || "" });
    });
    return out;
  }
  let GEO = null;
  async function geo() { if (!GEO) GEO = await fetch("geo.json").then(r => r.json()); return GEO; }
  function pip(lat, lon, flat) {   // point in polygon, flat [la,lo,la,lo...]
    let ins = false;
    for (let i = 0, j = flat.length - 2; i < flat.length; j = i, i += 2) {
      const yi = flat[i], xi = flat[i + 1], yj = flat[j], xj = flat[j + 1];
      if (((yi > lat) !== (yj > lat)) && (lon < (xj - xi) * (lat - yi) / (yj - yi) + xi)) ins = !ins;
    }
    return ins;
  }
  const WMO = { 0: "CLEAR", 1: "MAINLY CLEAR", 2: "PART CLOUD", 3: "OVERCAST", 45: "FOG", 48: "RIME FOG", 51: "LT DRIZZLE", 53: "DRIZZLE", 55: "HVY DRIZZLE",
    56: "FRZ DRIZZLE", 57: "FRZ DRIZZLE", 61: "LT RAIN", 63: "RAIN", 65: "HVY RAIN", 66: "FRZ RAIN", 67: "FRZ RAIN", 71: "LT SNOW", 73: "SNOW", 75: "HVY SNOW",
    77: "SNOW GRAINS", 80: "SHOWERS", 81: "SHOWERS", 82: "HVY SHOWERS", 85: "SNOW SHWRS", 86: "SNOW SHWRS", 95: "THUNDERSTORM", 96: "TS + HAIL", 99: "TS + HAIL" };
  const SQUAWKS = { "7500": "HIJACK / UNLAWFUL INTERFERENCE", "7600": "RADIO FAILURE", "7700": "GENERAL EMERGENCY", "7000": "UK CONSPICUITY (VFR)",
    "2000": "ENTERING SSR AREA, NO CODE ASSIGNED", "1200": "US VFR", "0000": "SSR DATA UNRELIABLE / NOT ASSIGNED", "7007": "UK AIRBORNE OBSERVATION",
    "7004": "UK AEROBATICS / DISPLAY", "7010": "UK IFR CIRCUIT TRAFFIC", "0024": "UK RADAR FLIGHT EVALUATION / CALIBRATION", "7401": "UK SAR OPERATIONS" };

  /* ================================================================ page registry */
  const PAGES = {};
  function render() {
    const P = PAGES[TAB]; if (!P) return;
    const y = page.scrollTop;
    const active = document.activeElement && page.contains(document.activeElement) ? document.activeElement.id : null;
    page.innerHTML = P.render();
    if (P.bind) P.bind();
    page.scrollTop = y;
    if (active && document.getElementById(active)) { const el = document.getElementById(active); el.focus(); if (el.setSelectionRange && el.value) el.setSelectionRange(el.value.length, el.value.length); }
  }
  function show() {
    const isPage = !!PAGES[TAB];
    document.body.classList.toggle("pagemode", isPage);
    if (isPage) { M.setSheet("closed"); page.scrollTop = 0; render(); if (PAGES[TAB].load) PAGES[TAB].load(false); }
  }
  tabbar.addEventListener("click", e => { const tb = e.target.closest(".tab"); if (tb) setTimeout(show, 0); });
  setInterval(() => { const P = PAGES[TAB]; if (P && P.live) P.live(); }, 2000);

  /* ================================================================ footer for pages */
  const _setFoot = window.setFoot;
  window.setFoot = function () {
    if (!PAGES[TAB]) { _setFoot(); return; }
    $("#footLeft").innerHTML = `<b style="color:#fff">${TITLE[TAB]}</b>`;
    $("#footControls").innerHTML = `${PAGES[TAB].load ? `<button id="pgRefresh">REFRESH</button>` : ""}<button id="pgPpi">PPI</button>`;
    const r = $("#pgRefresh"); if (r) r.onclick = () => PAGES[TAB].load(true);
    $("#pgPpi").onclick = () => window.__gotoTab("PPI");
  };

  /* ================================================================ 03 RAP - recognised air picture */
  let rapF = "ALL", rapQ = "";
  const watchSet = () => new Set((prefs.typeWatch || []).map(s => s.toUpperCase()));
  function rapRows() {
    const ws = watchSet(), q = rapQ.trim().toUpperCase();
    let L = [...tracks.values()].filter(t => !t.ex && t.x != null);
    const F = { MIL: t => t.ml, EMG: t => t.em, WATCH: t => ws.has((t.ty || "").toUpperCase()), HIGH: t => !t.gnd && t.al >= 24500, LOW: t => !t.gnd && t.al != null && t.al < 10000, GND: t => t.gnd };
    if (F[rapF]) L = L.filter(F[rapF]);
    if (q) L = L.filter(t => [t.f, t.r, t.hx, t.ty, t.sq].some(v => (v || "").toUpperCase().includes(q)));
    L.sort((a, b) => (a.rg || 9e9) - (b.rg || 9e9));
    return L;
  }
  function rapBody(L) {
    return L.slice(0, 300).map(t => { const id = ident(t);
      return `<tr data-k="${t.hx}"><td style="color:${id.c}" class="nw">${esc(t.f || t.r || t.hx.toUpperCase())}</td><td style="color:${id.c}">${id.s}</td><td>${esc(t.ty)}</td><td class="nw">${fl(t.al, t.gnd)}</td><td>${t.gs || ""}</td><td class="nw">${t.rg != null ? Math.round(t.rg) + "/" + b3(t.br ?? t.brg) : ""}</td><td>${esc(t.sq)}</td><td>${esc(t.src || "")}</td></tr>`; }).join("") || empty(8, "No tracks match.");
  }
  PAGES.RAP = {
    render() {
      const L = rapRows();
      return head("RECOGNISED AIR PICTURE", `<span id="rapCount">${L.length}</span> tracks within ${range} NM of ${esc(site.label)} // tap a track to hook it on the PPI`) +
        `<div class="chips" id="rapF">${["ALL", "MIL", "EMG", "WATCH", "HIGH", "LOW", "GND"].map(f => `<button data-f="${f}" class="${f === rapF ? "on" : ""}">${f}</button>`).join("")}</div>
        <div class="row"><input type="text" id="rapQ" placeholder="Filter callsign / reg / hex / type / squawk" value="${esc(rapQ)}" autocomplete="off"></div>` +
        table(["C/S", "ID", "TYPE", "HGT", "GS", "NM/BRG", "SQK", "SRC"], rapBody(L), "rapBody");
    },
    bind() {
      $("#rapF").onclick = e => { const b = e.target.closest("button"); if (b) { rapF = b.dataset.f; render(); } };
      $("#rapQ").oninput = e => { rapQ = e.target.value; this.live(); };
      $("#rapBody").onclick = e => { const tr = e.target.closest("tr[data-k]"); if (tr) hook(tr.dataset.k); };
    },
    live() { const b = $("#rapBody"); if (!b) return; const L = rapRows(); b.innerHTML = rapBody(L); $("#rapCount").textContent = L.length; },
  };

  /* ================================================================ 04 ALARMS */
  const seenWatch = new Set(); let lastFeedState = {};
  setInterval(() => {
    const ws = watchSet();
    for (const t of tracks.values()) {
      if (t.ex || t.x == null || seenWatch.has(t.hx) || !ws.has((t.ty || "").toUpperCase())) continue;
      seenWatch.add(t.hx);
      const cs = t.f || t.r || t.hx.toUpperCase();
      M.alarm("PRIORITY", "TYPE WATCH", cs, (t.ty || "") + " " + (t.rg != null ? Math.round(t.rg) + " NM" : ""));
      if (prefs.alertWatch) { M.toast(`<b style="color:var(--cyan)">TYPE WATCH</b> ${esc(cs)} ${esc(t.ty)} ${t.rg != null ? Math.round(t.rg) + " NM" : ""}`, "var(--cyan)", 5000); M.buzz(60); }
    }
    for (const f of Object.values(API.feeds)) {
      const was = lastFeedState[f.n];
      if (was !== undefined && was !== f.ok && f.ok !== null && was !== null) {
        M.alarm("ROUTINE", f.ok ? "FEED RECOVERED" : "FEED LOST", "", f.n + (f.e ? " - " + f.e : ""));
        if (prefs.alertFeed && !f.ok) M.toast(`<b>FEED LOST</b> ${esc(f.n)} ${esc(f.e || "")}`, "var(--red)", 3500);
      }
      lastFeedState[f.n] = f.ok;
    }
  }, 2000);
  API.onSite(s => { seenWatch.clear(); M.alarm("ROUTINE", "SITE", "", "Site set to " + s.label + " " + s.lat + " " + s.lon); });
  const sw = (k, label) => `<label class="sw"><span>${label}</span><input type="checkbox" data-pref="${k}" ${prefs[k] ? "checked" : ""}></label>`;
  function bindPrefs() { page.querySelectorAll("[data-pref]").forEach(c => c.onchange = () => { prefs[c.dataset.pref] = c.checked; M.savePrefs(); if (c.dataset.pref in opts) opts[c.dataset.pref] = c.checked; }); }
  const ruleSwitches = () => sw("alertEmg", "Emergency squawks 7500 / 7600 / 7700") + sw("alertMil", "Military aircraft enter range") +
    sw("alertWatch", "Type-watch aircraft seen") + sw("alertFeed", "Feed lost / recovered") + sw("sound", "Audible alarms") + sw("vibrate", "Vibrate");
  PAGES.ALARMS = {
    render() {
      const rows = M.alarms.slice(0, 200).map(a => `<tr><td class="nw">${zt(a.t)}</td><td class="lvl-${a.lvl}">${a.lvl}</td><td>${esc(a.kind)}</td><td>${esc(a.trk)}</td><td>${esc(a.detail)}</td></tr>`).join("");
      return head("ALARM LOG", `${M.alarms.length} entries this session`, `<button id="alTest">TEST SOUND</button><button id="alClear">CLEAR</button>`) +
        table(["TIME", "PREC", "TYPE", "TRACK", "DETAIL"], rows || empty(5, "No alarms yet."), "alBody") +
        `<h3>ALARM RULES</h3>${ruleSwitches()}<div class="note">Precedence: FLASH emergency squawks, IMMEDIATE exercise leakers, PRIORITY military / type-watch, ROUTINE feed and system events.</div>`;
    },
    bind() { $("#alClear").onclick = () => { M.alarms.length = 0; render(); }; $("#alTest").onclick = () => M.beep(880); bindPrefs(); },
    live() { const b = $("#alBody"); if (b && M.alarms.length && b.rows.length !== Math.min(200, M.alarms.length)) render(); },
  };

  /* ================================================================ 05 MIL AIR - military worldwide + emergency squawks */
  async function loadEmg() {
    const out = [];
    let ok = 0, err = null;
    for (const sq of ["7500", "7600", "7700"]) {
      let d;
      try { d = await API.pjson("https://api.adsb.lol/v2/sqk/" + sq, 20000); ok++; } catch (e) { err = e; continue; }
      finally { await new Promise(r => setTimeout(r, 1200)); }   // be gentle with the public API
      for (const a of d.ac || []) { const has = a.lat != null; const g = has ? API.gc(site.lat, site.lon, a.lat, a.lon) : [null, null];
        out.push({ hx: a.hex, f: (a.flight || "").trim(), r: a.r || "", ty: a.t || "", sq, al: a.alt_baro === "ground" ? 0 : a.alt_baro, gnd: a.alt_baro === "ground", d: g[0] == null ? null : Math.round(g[0]), b: g[1] }); }
    }
    if (!ok && err) throw err;
    return out.sort((a, b) => (a.d ?? 9e9) - (b.d ?? 9e9));
  }
  PAGES.MILAIR = {
    load(force) { M.loadMil(force); load("MILAIR", () => tracked("MIL/EMG", loadEmg), 60000, force); },
    render() {
      const L = M.MIL.list || [], E = (D.MILAIR && D.MILAIR.data) || [];
      const near = L.filter(m => m.d != null && m.d <= range).length;
      const mr = L.slice(0, 300).map(m => `<tr data-k="${m.hx}"><td style="color:var(--amber)" class="nw">${esc(m.f || m.r || m.hx.toUpperCase())}</td><td>${esc(m.ty)}</td><td>${esc(m.r)}</td><td class="nw">${fl(m.al, m.gnd)}</td><td class="nw">${m.d == null ? "" : m.d + "/" + b3(m.b)}</td><td>${esc(m.sq)}</td></tr>`).join("");
      const er = E.map(m => `<tr data-k="${m.hx}"><td style="color:var(--red)" class="nw">${esc(m.f || m.r || m.hx.toUpperCase())}</td><td class="lvl-FLASH">${m.sq}</td><td>${esc(m.ty)}</td><td class="nw">${fl(m.al, m.gnd)}</td><td class="nw">${m.d == null ? "" : m.d + "/" + b3(m.b)}</td></tr>`).join("");
      return head("MILITARY - GLOBAL FEED", `${L.length} aircraft flagged military by the adsb.lol community database // ${near} inside ${range} NM // ${M.MIL.busy ? "UPDATING…" : "Updated " + ago(M.MIL.at)}`) +
        table(["C/S", "TYPE", "REG", "HGT", "NM/BRG", "SQK"], mr || empty(6, M.MIL.busy ? "Loading…" : "No data."), "milBody") +
        head("EMERGENCY SQUAWKS - WORLDWIDE", `7500 HIJACK / 7600 RADIO FAIL / 7700 EMERGENCY // ${status(D.MILAIR)}`) +
        table(["C/S", "SQK", "TYPE", "HGT", "NM/BRG"], er || empty(5, "None reported."), "emgBody") +
        `<div class="note">Reported codes are unverified: pilots sometimes select them in error, and some operators squawk 7700 for test flights. Tap a row: hook it if it is in the picture, otherwise open it on the globe.</div>`;
    },
    bind() { for (const id of ["#milBody", "#emgBody"]) $(id).onclick = e => { const tr = e.target.closest("tr[data-k]"); if (!tr) return; const hx = tr.dataset.k;
      if (tracks.has(hx)) hook(hx); else openUrl("https://globe.adsb.lol/?icao=" + encodeURIComponent(hx)); }; },
    live() { if (M.MIL.at !== this._at) { this._at = M.MIL.at; render(); } },
  };

  /* ================================================================ 06 INT - contact dossier + lookup */
  const dossierCache = {};
  async function dossier(hx) {
    if (dossierCache[hx]) return dossierCache[hx];
    const t = tracks.get(hx) || {}, out = { hx };
    await tracked("ENRICH", async () => {
      try { const d = await API.pjson("https://api.adsbdb.com/v0/aircraft/" + encodeURIComponent(hx.replace("~", "")), 12000);
        const a = (d.response || {}).aircraft; if (a && typeof a === "object") out.ac = a; } catch (e) {}
      if (t.f) try { const d = await API.pjson("https://api.adsbdb.com/v0/callsign/" + encodeURIComponent(t.f), 12000);
        const r = (d.response || {}).flightroute; if (r && typeof r === "object") out.route = r; } catch (e) {}
      try { const d = await API.pjson("https://api.planespotters.net/pub/photos/hex/" + encodeURIComponent(hx.replace("~", "")), 12000);
        const p = (d.photos || [])[0]; if (p) out.photo = { src: (p.thumbnail_large || p.thumbnail || {}).src, credit: "Photo © " + (p.photographer || "") + " / planespotters.net", link: p.link }; } catch (e) {}
      // fallback, as desktop Sky Control: adsbdb's airport-data.com photo (planespotters refuses some server IPs)
      if (!(out.photo && out.photo.src) && out.ac && (out.ac.url_photo || out.ac.url_photo_thumbnail))
        out.photo = { src: out.ac.url_photo || out.ac.url_photo_thumbnail, credit: "Photo: airport-data.com via adsbdb" };
    });
    return (dossierCache[hx] = out);
  }
  let intLookup = { q: "", res: null, busy: false, err: "" };
  async function doLookup(q) {
    q = q.trim().toUpperCase(); if (!q) return;
    intLookup = { q, res: null, busy: true, err: "" }; render();
    try {
      const c = q.replace(/\s+/g, "");
      let kind, url;
      if (/^[0-7]{4}$/.test(c)) { intLookup.res = { kind: "SQUAWK", text: SQUAWKS[c] || "Discrete code (ATC-assigned)" }; }
      else {
        if (/^~?[0-9A-F]{6}$/.test(c)) { kind = "HEX"; url = "https://api.adsb.lol/v2/hex/" + c.replace("~", "").toLowerCase(); }
        else if (c.includes("-") || /^(G|N|D|F|I|EC|CS|PH|OO|OE|SE|LN|OY|HB|EI|9H|ZS|VH|ZK|JA|HL|B|VT|C)[A-Z0-9]{3,5}$/.test(c) && /\d/.test(c) === false) { kind = "REG"; url = "https://api.adsb.lol/v2/reg/" + c; }
        else { kind = "CALLSIGN"; url = "https://api.adsb.lol/v2/callsign/" + c; }
        const d = await API.pjson(url, 15000);
        intLookup.res = { kind, ac: (d.ac || []).map(a => ({ hx: a.hex, f: (a.flight || "").trim(), r: a.r, ty: a.t, al: a.alt_baro, la: a.lat, lo: a.lon })) };
      }
    } catch (e) { intLookup.err = String(e.message || e); }
    intLookup.busy = false; render();
  }
  let intHx = null, intData = null;
  PAGES.INT = {
    render() {
      const hx = lastHx; let dos = `<div class="item">No contact hooked. Hook a track on the PPI, RAP or MIL AIR tab to build a dossier.</div>`;
      if (hx) {
        const t = tracks.get(hx) || {}, d = intHx === hx ? intData : null, ac = (d && d.ac) || {}, rt = (d && d.route) || null;
        if (intHx !== hx) { intHx = hx; intData = null; dossier(hx).then(x => { if (intHx === hx) { intData = x; if (TAB === "INT") render(); } }); }
        const ap = o => o ? `${esc(o.icao_code || "")} ${esc(o.name || "")}` : "";
        dos = `<div class="item"><b style="font-size:18px;color:#fff">${esc(t.f || t.r || hx.toUpperCase())}</b><br><small>HEX ${hx.toUpperCase()} // ${esc(t.r || ac.registration || "")} // ${esc(t.ty || ac.icao_type || "")}</small>
          ${d && d.photo && d.photo.src ? `<img class="photo" src="/proxy?u=${encodeURIComponent(d.photo.src)}" alt=""><div class="credit">${esc(d.photo.credit || "")}</div>` : ""}
          <div class="kv">
          <div class="k">TYPE</div><div class="v">${esc([ac.manufacturer, ac.type].filter(Boolean).join(" ")) || esc(t.ty) || "—"}</div>
          <div class="k">OPERATOR</div><div class="v">${esc(ac.registered_owner || "—")}</div>
          <div class="k">COUNTRY</div><div class="v">${esc(ac.registered_owner_country_name || "—")}</div>
          <div class="k">ROUTE</div><div class="v">${rt ? ap(rt.origin) + " → " + ap(rt.destination) : "—"}</div>
          <div class="k">HEIGHT</div><div class="v">${fl(t.al, t.gnd)} ${t.al != null ? "(" + t.al + " ft)" : ""}</div>
          <div class="k">SPEED/TRK</div><div class="v">${t.gs || "—"} kt / ${b3(t.tr)}</div>
          <div class="k">SQUAWK</div><div class="v">${esc(t.sq || "—")} ${t.sq && SQUAWKS[t.sq] ? "(" + SQUAWKS[t.sq] + ")" : ""}</div>
          <div class="k">RNG/BRG</div><div class="v">${t.rg != null ? Math.round(t.rg) + " NM / " + b3(t.br ?? t.brg) : "—"}</div>
          <div class="k">PATTERN</div><div class="v">${esc(t.pat || "—")}</div></div>
          ${d ? "" : `<div class="note">Looking up registry, route and photo…</div>`}
          <div class="row"><button data-u="https://globe.adsb.lol/?icao=${hx}">GLOBE ↗</button><button data-u="https://www.planespotters.net/hex/${hx.toUpperCase()}">PLANESPOTTERS ↗</button><button id="intHook">SHOW ON PPI</button></div></div>`;
      }
      const ws = watchSet();
      const notable = [...tracks.values()].filter(t => !t.ex && t.x != null && (t.ml || t.em || ws.has((t.ty || "").toUpperCase()) || (t.sq && SQUAWKS[t.sq] && !["7000", "2000", "1200"].includes(t.sq))))
        .sort((a, b) => (a.rg || 9e9) - (b.rg || 9e9));
      const nr = notable.map(t => `<tr data-k="${t.hx}"><td style="color:${ident(t).c}" class="nw">${esc(t.f || t.r || t.hx.toUpperCase())}</td><td>${esc(t.ty)}</td><td>${t.em ? "EMERGENCY" : t.ml ? "MILITARY" : ws.has((t.ty || "").toUpperCase()) ? "TYPE WATCH" : esc(SQUAWKS[t.sq] || "")}</td><td class="nw">${Math.round(t.rg || 0)} NM</td></tr>`).join("");
      const L = intLookup;
      let lr = "";
      if (L.busy) lr = `<div class="item">Looking up ${esc(L.q)}…</div>`;
      else if (L.err) lr = `<div class="item" style="color:var(--red)">${esc(L.err)}</div>`;
      else if (L.res && L.res.kind === "SQUAWK") lr = `<div class="item"><b>SQUAWK ${esc(L.q)}</b><br>${esc(L.res.text)}</div>`;
      else if (L.res) lr = L.res.ac.length ? L.res.ac.map(a => `<div class="item" data-hx="${a.hx}"><b>${esc(a.f || a.r || a.hx.toUpperCase())}</b> <small>${esc(a.ty || "")} ${esc(a.r || "")} HEX ${a.hx.toUpperCase()} ${a.la != null ? "// " + Math.round(API.gc(site.lat, site.lon, a.la, a.lo)[0]) + " NM from site" : "// no position"} ${a.al != null ? "// " + fl(a.al === "ground" ? 0 : a.al, a.al === "ground") : ""}</small></div>`).join("")
        : `<div class="item">${esc(L.res.kind)} ${esc(L.q)}: not airborne / not seen by the network right now.</div>`;
      return head("CONTACT DOSSIER", "Public registry (adsbdb), route and photo (planespotters / airport-data.com) for the hooked contact") + dos +
        `<h3>MANUAL LOOKUP (ICAO HEX / REG / SQUAWK / CALLSIGN)</h3><div class="row"><input type="text" id="intQ" placeholder="e.g. 43C6F5, G-EZAA, 7600, RRR2353" value="${esc(L.q)}" autocomplete="off"><button id="intGo">DECODE</button></div>${lr}
        <h3>NOTABLE CONTACTS IN PICTURE (${notable.length})</h3>` + table(["C/S", "TYPE", "WHY", "RNG"], nr || empty(4, "Nothing notable in range."), "intNot");
    },
    bind() {
      page.querySelectorAll("[data-u]").forEach(b => b.onclick = () => openUrl(b.dataset.u));
      const h = $("#intHook"); if (h) h.onclick = () => hook(lastHx);
      $("#intGo").onclick = () => doLookup($("#intQ").value); $("#intQ").onkeydown = e => { if (e.key === "Enter") doLookup(e.target.value); };
      $("#intNot").onclick = e => { const tr = e.target.closest("tr[data-k]"); if (tr) { lastHx = tr.dataset.k; render(); } };
      page.querySelectorAll("[data-hx]").forEach(el => el.onclick = () => { const hx = el.dataset.hx; if (tracks.has(hx)) { lastHx = hx; render(); } else openUrl("https://globe.adsb.lol/?icao=" + hx); });
    },
  };

  /* ================================================================ 07 ACM - airspace */
  let acmF = "ALL";
  PAGES.ACM = {
    load() { if (!GEO) geo().then(() => { if (TAB === "ACM") render(); }); },
    render() {
      if (!GEO) return head("AIRSPACE", "Loading airspace data…");
      let L = GEO.airspace.map(v => ({ name: v[0], cat: v[1], pts: v[2], lo: v[3], hi: v[4], d: API.gc(site.lat, site.lon, v[5], v[6])[0] })).filter(v => v.d <= 150);
      const inside = L.filter(v => pip(site.lat, site.lon, v.pts));
      if (acmF !== "ALL") L = L.filter(v => v.cat === acmF);
      L.sort((a, b) => a.d - b.d);
      const col = c => ({ DANGER: "#ff4d4d", RESTRICT: "#ff9a3d", CTR: "#6fd0ff", CTA: "#6fb3e8", ATZ: "#62f29a", MATZ: "#f2b632", TMZ: "#ff5cf0" }[c] || "#cfe2ef");
      const rows = L.slice(0, 250).map((v, i) => `<tr data-k="${Math.round(v.d)}"><td style="color:${col(v.cat)}">${esc(v.name)}</td><td>${v.cat}</td><td class="nw">${esc(v.lo)}</td><td class="nw">${esc(v.hi)}</td><td class="nw">${Math.round(v.d)}</td></tr>`).join("");
      return head("UK CONTROLLED & DANGER AIRSPACE", `UK AIP / YAIXM // within 150 NM of ${esc(site.label)} // overlay ${opts.airspace !== false ? "ON" : "OFF"}`, `<button id="acmTog">${opts.airspace !== false ? "HIDE" : "SHOW"} OVERLAY</button>`) +
        `<div class="item"><b>SITE IS INSIDE:</b> ${inside.length ? inside.map(v => `<span style="color:${col(v.cat)}">${esc(v.name)} (${v.cat} ${esc(v.lo)}-${esc(v.hi)})</span>`).join(", ") : "no listed volume (class G)"}</div>
        <div class="chips" id="acmF">${["ALL", "CTR", "CTA", "ATZ", "MATZ", "DANGER", "RESTRICT", "TMZ"].map(f => `<button data-f="${f}" class="${f === acmF ? "on" : ""}">${f}</button>`).join("")}</div>` +
        table(["NAME", "CAT", "LOWER", "UPPER", "NM"], rows || empty(5, "No airspace in this area (UK coverage only)."), "acmBody") +
        `<div class="note">Tap a volume to show it on the PPI. Not for navigation: check NOTAMs and the current AIP.</div>`;
    },
    bind() {
      const f = $("#acmF"); if (!f) return;
      f.onclick = e => { const b = e.target.closest("button"); if (b) { acmF = b.dataset.f; render(); } };
      $("#acmTog").onclick = () => { opts.airspace = prefs.airspace = opts.airspace === false; M.savePrefs(); render(); };
      $("#acmBody").onclick = e => { const tr = e.target.closest("tr[data-k]"); if (!tr) return; const need = +tr.dataset.k + 10;
        window.__gotoTab("PPI"); setTimeout(() => { while (range < need && range < 250) stepRange(1); setFoot(); }, 30); };
    },
  };
  const _drawMap = window.drawMap;
  window.drawMap = function () {
    if (opts.airspace === false && mapData && mapData.airspace) { const a = mapData.airspace; mapData.airspace = []; try { _drawMap(); } finally { mapData.airspace = a; } }
    else _drawMap();
  };

  /* ================================================================ 08 METOC */
  async function loadMetoc() {
    const out = {};
    const u = `https://api.open-meteo.com/v1/forecast?latitude=${site.lat.toFixed(4)}&longitude=${site.lon.toFixed(4)}` +
      "&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m,dew_point_2m" +
      "&hourly=temperature_2m,precipitation_probability,weather_code,cloud_cover,visibility,wind_speed_10m,wind_direction_10m,wind_gusts_10m,freezing_level_height" +
      "&daily=sunrise,sunset&forecast_hours=24&forecast_days=2&wind_speed_unit=kn&timezone=auto";
    out.wx = await tracked("MET", () => API.pjson(u, 15000)).catch(e => ({ err: String(e.message || e) }));
    out.metars = await tracked("METAR", () => API.metars()).catch(() => []);
    if (out.metars.length) {
      try { const t = await API.pjson("https://aviationweather.gov/api/data/taf?format=json&ids=" + out.metars.slice(0, 4).map(m => m.id).join(","), 15000);
        out.tafs = (Array.isArray(t) ? t : []).map(x => ({ id: x.icaoId, raw: x.rawTAF || "" })); } catch (e) { out.tafs = []; }
    }
    out.sigmets = await tracked("SIGMET", async () => {
      const d = await API.pjson("https://aviationweather.gov/api/data/isigmet?format=json", 20000);
      return (Array.isArray(d) ? d : []).filter(s => (s.coords || []).some(c => API.gc(site.lat, site.lon, c.lat, c.lon)[0] < 400))
        .map(s => ({ fir: s.firName || s.firId || "", hz: s.hazard || "", q: s.qualifier || "", top: s.top, base: s.base, raw: s.rawSigmet || "" }));
    }).catch(() => []);
    return out;
  }
  PAGES.METOC = {
    load(force) { load("METOC", loadMetoc, 600000, force); },
    render() {
      const s = D.METOC, d = s && s.data;
      let h = head("SITE WEATHER", `${esc(site.label)} // Open-Meteo, aviationweather.gov, NOAA SWPC // ${status(s)}`);
      if (!d) return h + `<div class="item">${s && s.busy ? "Loading…" : "No data yet."}</div>`;
      const w = d.wx || {}, c = w.current || {};
      if (c.temperature_2m != null) {
        h += `<div class="wxnow"><div><b>${Math.round(c.temperature_2m)}°</b><span>TEMP (FEELS ${Math.round(c.apparent_temperature)}°)</span></div>
          <div><b>${b3(c.wind_direction_10m)}/${Math.round(c.wind_speed_10m)}</b><span>WIND KT G${Math.round(c.wind_gusts_10m)}</span></div>
          <div><b>${Math.round(c.pressure_msl)}</b><span>QNH-ISH hPa (MSL)</span></div>
          <div><b>${esc(WMO[c.weather_code] || c.weather_code)}</b><span>WEATHER</span></div>
          <div><b>${c.cloud_cover}%</b><span>CLOUD</span></div><div><b>${Math.round(c.dew_point_2m)}°</b><span>DEW POINT (RH ${c.relative_humidity_2m}%)</span></div></div>`;
        const dl = w.daily || {};
        if (dl.sunrise) h += `<div class="note">SUNRISE ${(dl.sunrise[0] || "").slice(11)} // SUNSET ${(dl.sunset[0] || "").slice(11)} (local)</div>`;
        const H = w.hourly || {};
        const rows = (H.time || []).map((t, i) => `<tr><td class="nw">${t.slice(11, 13)}</td><td>${esc(WMO[H.weather_code[i]] || "")}</td><td>${Math.round(H.temperature_2m[i])}°</td><td class="nw">${b3(H.wind_direction_10m[i])}/${Math.round(H.wind_speed_10m[i])}G${Math.round(H.wind_gusts_10m[i])}</td><td>${H.visibility[i] != null ? Math.round(H.visibility[i] / 1000) : ""}</td><td>${H.cloud_cover[i]}%</td><td>${H.precipitation_probability[i] ?? ""}%</td><td>${H.freezing_level_height[i] != null ? Math.round(H.freezing_level_height[i] * 3.281 / 100) * 100 : ""}</td></tr>`).join("");
        h += `<h3>NEXT 24 HOURS</h3>` + table(["HR", "WX", "T", "WIND", "VIS km", "CLD", "PPN", "FRZL ft"], rows);
      } else h += `<div class="item" style="color:var(--red)">Forecast unavailable ${esc(w.err || "")}</div>`;
      const catc = c => ({ VFR: "#3dff7a", MVFR: "#6fb3e8", IFR: "#ff4d4d", LIFR: "#ff5cf0" }[c] || "#fff");
      h += `<h3>AERODROME METAR / TAF</h3>` + (d.metars.map(m => { const taf = (d.tafs || []).find(t => t.id === m.id);
        return `<div class="met"><b style="color:${catc(m.cat)}">${esc(m.id)} ${esc(m.cat)}</b> <small style="color:var(--dim)">${m.d} NM ${esc(m.name)}</small><br>${esc(m.raw)}${taf ? `<br><span style="color:var(--txt2)">${esc(taf.raw)}</span>` : ""}</div>`; }).join("") || `<div class="met">No reports nearby.</div>`);
      h += `<h3>SIGMET IN AOR (400 NM)</h3>` + (d.sigmets.map(x => `<div class="met"><b style="color:var(--amber)">${esc(x.fir)} ${esc(x.q)} ${esc(x.hz)}</b> <small>${x.base != null ? x.base : "SFC"}-${x.top != null ? x.top : ""} ft</small><br><small>${esc(x.raw.slice(0, 300))}</small></div>`).join("") || `<div class="met">No SIGMETs affecting the area.</div>`);
      const sw = spaceWx || {};
      h += `<h3>SPACE WEATHER / HF PROPAGATION</h3><div class="met">Kp ${sw.kp ?? "—"} ${sw.kp >= 5 ? "<b style='color:var(--red)'>GEOMAGNETIC STORM - HF/GNSS DEGRADED</b>" : ""}<br>` +
        ["R", "S", "G"].map(k => `${k}${esc((sw[k] || {}).scale ?? "-")} ${esc((sw[k] || {}).text || "")}`).join("  //  ") + `</div>
        <div class="note">R = radio blackout, S = solar radiation, G = geomagnetic storm (NOAA scales 0-5).</div>`;
      return h;
    },
  };

  /* ================================================================ 10 INTSUM */
  async function loadIntsum() {
    const out = { quakes: [], gdacs: [], floods: [], news: [] };
    const start = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 19);
    await tracked("SEISMIC", async () => {
      const near = await API.pjson(`https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&orderby=time&limit=40&latitude=${site.lat.toFixed(3)}&longitude=${site.lon.toFixed(3)}&maxradiuskm=1000&minmagnitude=2&starttime=${start}`, 25000);
      const big = await API.pjson(`https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&orderby=time&limit=30&minmagnitude=6&starttime=${start}`, 25000);
      const seen = new Set();
      for (const [scope, fc] of [["REGIONAL", near], ["GLOBAL M6+", big]]) for (const f of fc.features || []) {
        if (seen.has(f.id)) continue; seen.add(f.id); const p = f.properties || {}, c = (f.geometry || {}).coordinates || [];
        out.quakes.push({ scope, mag: p.mag, place: p.place || "", t: new Date(p.time), depth: c[2], url: p.url });
      }
    }).catch(() => {});
    await tracked("GDACS", async () => { out.gdacs = rssItems(await API.ptext("https://www.gdacs.org/xml/rss.xml", 25000), "GDACS").slice(0, 30); }).catch(() => {});
    await tracked("FLOODS", async () => {
      const d = await API.pjson(`https://environment.data.gov.uk/flood-monitoring/id/floods?lat=${site.lat.toFixed(4)}&long=${site.lon.toFixed(4)}&dist=60`, 20000);
      out.floods = (d.items || []).map(f => ({ sev: f.severity || "", area: f.eaAreaName || (f.floodArea || {}).label || f.description || "", t: new Date(f.timeRaised || 0) }));
    }).catch(() => {});
    await tracked("NEWS", async () => {
      for (const u of RSS) { try { out.news.push(...rssItems(await API.ptext(u, 20000), u.includes("gov.uk") ? "MOD" : u.includes("england") ? "BBC ENG" : "BBC UK")); } catch (e) {} }
      if (!out.news.length) throw new Error("no feeds");
      out.news.sort((a, b) => b.when - a.when);
    }).catch(() => {});
    return out;
  }
  PAGES.INTSUM = {
    load(force) { load("INTSUM", loadIntsum, 600000, force); },
    render() {
      const s = D.INTSUM, d = s && s.data;
      let h = head("INTELLIGENCE SUMMARY", `Open sources: USGS, GDACS, Environment Agency, BBC, gov.uk // ${status(s)}`);
      if (!d) return h + `<div class="item">${s && s.busy ? "Loading…" : "No data yet."}</div>`;
      const dt = t => isNaN(t) ? "" : String(t.getUTCDate()).padStart(2, "0") + " " + zt(t).slice(0, 4) + "Z";
      h += `<h3>EARTHQUAKES - LAST 7 DAYS</h3>` + table(["SCOPE", "MAG", "LOCATION", "WHEN"], d.quakes.map((q, i) => `<tr data-u="${esc(q.url || "")}"><td>${q.scope}</td><td style="color:${q.mag >= 6 ? "var(--red)" : q.mag >= 4 ? "var(--amber)" : "#fff"}">${q.mag != null ? q.mag.toFixed(1) : ""}</td><td>${esc(q.place)}</td><td class="nw">${dt(q.t)}</td></tr>`).join("") || empty(4, "None."));
      h += `<h3>GLOBAL DISASTERS (GDACS)</h3>` + table(["ALERT", "EVENT", "WHEN"], d.gdacs.map(g => `<tr data-u="${esc(g.link)}"><td style="color:${{ Red: "var(--red)", Orange: "#ff9a3d", Green: "var(--green)" }[g.level] || "#fff"}">${esc(g.level || "")}</td><td>${esc(g.title)}</td><td class="nw">${dt(g.when)}</td></tr>`).join("") || empty(3, "None."));
      h += `<h3>FLOOD WARNINGS - 60 KM (ENGLAND)</h3>` + table(["SEVERITY", "AREA", "RAISED"], d.floods.map(f => `<tr><td>${esc(f.sev)}</td><td>${esc(f.area)}</td><td class="nw">${dt(f.t)}</td></tr>`).join("") || empty(3, "No warnings in force."));
      h += `<h3>NEWS WIRE</h3>` + table(["SRC", "HEADLINE", "WHEN"], d.news.slice(0, 40).map(n => `<tr data-u="${esc(n.link)}"><td class="nw">${esc(n.src)}</td><td>${esc(n.title)}</td><td class="nw">${dt(n.when)}</td></tr>`).join("") || empty(3, "No news feeds reachable."));
      return h + `<div class="note">Tap a row to open the source in your browser.</div>`;
    },
    bind() { page.querySelectorAll("tr[data-u]").forEach(tr => tr.onclick = () => { if (tr.dataset.u) openUrl(tr.dataset.u); }); },
  };

  /* ================================================================ 11 RMP - AIS surface picture */
  const NAV = ["UNDER WAY (ENGINE)", "AT ANCHOR", "NOT UNDER COMMAND", "RESTRICTED MANOEUVRE", "CONSTRAINED BY DRAUGHT", "MOORED", "AGROUND", "FISHING", "UNDER WAY (SAIL)"];
  const ships = new Map(); let ais = null, aisRetry = 0, aisBox = "";
  function aisWanted() { return !!prefs.aisKey && (prefs.ships || TAB === "RMP"); }
  function aisConnect() {
    const f = feed("AIS");
    if (!prefs.aisKey) { Object.assign(f, { ok: null, e: "no key" }); return; }
    if (ais) return;
    const dLa = Math.max(0.3, range / 60), dLo = dLa / Math.max(0.2, Math.cos(site.lat * D2R));
    aisBox = site.lat + "," + site.lon + "," + range;
    try { ais = new WebSocket("wss://stream.aisstream.io/v0/stream"); } catch (e) { Object.assign(f, { ok: false, e: "socket failed" }); return; }
    ais.binaryType = "arraybuffer";
    ais.onopen = () => ais.send(JSON.stringify({ APIKey: prefs.aisKey, BoundingBoxes: [[[site.lat - dLa, site.lon - dLo], [site.lat + dLa, site.lon + dLo]]],
      FilterMessageTypes: ["PositionReport", "ShipStaticData", "StandardClassBPositionReport"] }));
    ais.onmessage = ev => {
      let m; try { m = JSON.parse(typeof ev.data === "string" ? ev.data : new TextDecoder().decode(ev.data)); } catch (e) { return; }
      if (m.error) { Object.assign(f, { ok: false, e: String(m.error).slice(0, 40) }); return; }
      const md = m.MetaData || {}, id = md.MMSI; if (!id) return;
      const s = ships.get(id) || { mmsi: id }; s.name = (md.ShipName || s.name || "").trim(); s.t = Date.now();
      const pr = (m.Message || {}).PositionReport || (m.Message || {}).StandardClassBPositionReport;
      if (pr) { s.lat = pr.Latitude ?? md.latitude; s.lon = pr.Longitude ?? md.longitude; s.sog = pr.Sog; s.cog = pr.Cog; s.nav = pr.NavigationalStatus; }
      const sd = (m.Message || {}).ShipStaticData; if (sd) { s.type = sd.Type; s.dest = (sd.Destination || "").trim(); if (sd.Name) s.name = sd.Name.trim(); }
      ships.set(id, s); Object.assign(f, { ok: true, c: ships.size, e: "" }); aisRetry = 0;
    };
    ais.onclose = () => { ais = null; if (aisWanted()) { aisRetry = Math.min(60, aisRetry * 2 + 5); setTimeout(() => { if (aisWanted()) aisConnect(); }, aisRetry * 1000); } };
    ais.onerror = () => Object.assign(f, { ok: false, e: "connection error" });
  }
  function aisStop() { if (ais) { const a = ais; ais = null; a.onclose = null; try { a.close(); } catch (e) {} } }
  setInterval(() => {
    for (const [k, s] of ships) if (Date.now() - s.t > 20 * 60000) ships.delete(k);
    if (aisWanted() && !ais) aisConnect();
    if (!aisWanted() && ais) aisStop();
    if (ais && aisBox !== site.lat + "," + site.lon + "," + range) { aisStop(); ships.clear(); aisConnect(); }
  }, 3000);
  const shipType = t => t == null ? "" : t >= 80 && t < 90 ? "TANKER" : t >= 70 && t < 80 ? "CARGO" : t >= 60 && t < 70 ? "PASSENGER" : t === 30 ? "FISHING" :
    t === 35 ? "MILITARY" : t === 52 ? "TUG" : t === 51 ? "SAR" : t === 55 ? "LAW ENF" : t === 36 ? "SAILING" : t === 37 ? "PLEASURE" : t >= 40 && t < 50 ? "HSC" : "OTHER";
  PAGES.RMP = {
    load() { if (prefs.aisKey && !ais) aisConnect(); },
    render() {
      const f = feed("AIS");
      if (!prefs.aisKey) return head("RECOGNISED MARITIME PICTURE", "AIS (aisstream.io)") +
        `<div class="item">AIS needs a free aisstream.io API key. Get one at aisstream.io, then enter it in <b>15 SOP / CONFIG</b>. Your desktop Sky Control / Fire Control already has one in its settings.</div>
        <div class="row"><button data-u="https://aisstream.io/">GET FREE KEY ↗</button><button id="rmpCfg">OPEN SOP / CONFIG</button></div>`;
      const L = [...ships.values()].filter(s => s.lat != null).map(s => Object.assign(s, (g => ({ d: g[0], b: g[1] }))(API.gc(site.lat, site.lon, s.lat, s.lon)))).sort((a, b) => a.d - b.d);
      const rows = L.slice(0, 300).map(s => `<tr><td style="color:${s.type === 35 ? "var(--amber)" : "#9ad0ff"}">${esc(s.name || "MMSI " + s.mmsi)}</td><td>${shipType(s.type)}</td><td>${s.sog != null ? s.sog.toFixed(1) : ""}</td><td>${b3(s.cog)}</td><td class="nw">${Math.round(s.d)}/${b3(s.b)}</td><td>${esc(NAV[s.nav] || "")}</td><td>${esc(s.dest || "")}</td></tr>`).join("");
      return head("RECOGNISED MARITIME PICTURE", `AIS (aisstream.io) // ${L.length} vessels within ~${range} NM // ${f.ok ? "STREAMING" : f.ok === false ? "<span style='color:var(--red)'>" + esc(f.e) + "</span>" : "CONNECTING…"} // PPI overlay ${prefs.ships ? "ON" : "OFF"}`,
        `<button id="rmpTog">${prefs.ships ? "HIDE ON PPI" : "SHOW ON PPI"}</button>`) +
        table(["VESSEL", "TYPE", "SOG", "COG", "NM/BRG", "STATUS", "DEST"], rows || empty(7, "Waiting for vessel reports…"), "rmpBody") +
        `<div class="note">Community AIS data. Coverage is coastal; inland sites see few or no vessels.</div>`;
    },
    bind() {
      page.querySelectorAll("[data-u]").forEach(b => b.onclick = () => openUrl(b.dataset.u));
      const c = $("#rmpCfg"); if (c) c.onclick = () => window.__gotoTab("CONFIG");
      const t = $("#rmpTog"); if (t) t.onclick = () => { prefs.ships = opts.ships = !prefs.ships; M.savePrefs(); render(); };
    },
    live() { render(); },
  };
  const _drawTracks = window.drawTracks;
  window.drawTracks = function (dt) {
    _drawTracks(dt);
    if (TAB !== "PPI" || !prefs.ships || !ships.size) return;
    ctx.save(); ctx.font = "9px monospace";
    for (const s of ships.values()) {
      if (s.lat == null) continue; const xy = fwd(s.lat, s.lon), X = sx(xy[0]), Y = sy(xy[1]);
      if (Math.hypot(X - cx, Y - cy) > R) continue;
      ctx.strokeStyle = ctx.fillStyle = s.type === 35 ? "#f2b632" : "#9ad0ff"; ctx.globalAlpha = 0.85; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(X, Y - 4); ctx.lineTo(X + 4, Y); ctx.lineTo(X, Y + 4); ctx.lineTo(X - 4, Y); ctx.closePath(); ctx.stroke();
      if (s.sog > 1 && s.cog != null) { const d = s.sog / 6 * scale(); ctx.beginPath(); ctx.moveTo(X, Y); ctx.lineTo(X + Math.sin(s.cog * D2R) * d, Y - Math.cos(s.cog * D2R) * d); ctx.stroke(); }
      if (opts.labels && range <= 60 && s.name) ctx.fillText(s.name.slice(0, 14), X + 6, Y + 3);
    }
    ctx.restore();
  };

  /* ================================================================ 12 COMMS */
  PAGES.COMMS = {
    load() { if (!GEO) geo().then(() => { if (TAB === "COMMS") render(); }); },
    render() {
      let h = head("COMMUNICATIONS", "Airfield frequencies (OurAirports) and saved radio links");
      if (GEO) {
        const aps = GEO.airports.map(a => ({ id: a[0], la: a[1], lo: a[2], name: a[5], d: API.gc(site.lat, site.lon, a[1], a[2])[0] }))
          .filter(a => a.d <= 60 && GEO.freqs[a.id]).sort((a, b) => a.d - b.d).slice(0, 40);
        const rows = aps.map(a => GEO.freqs[a.id].map((f, i) => `<tr data-k="${a.id}"><td class="nw">${i ? "" : `<b>${esc(a.id)}</b>`}</td><td>${i ? "" : esc(a.name) + ` <small style="color:var(--dim)">${Math.round(a.d)} NM</small>`}</td><td>${esc(f[0])}</td><td class="nw" style="color:#fff">${Number(f[2]).toFixed(3)}</td></tr>`).join("")).join("");
        h += `<h3>AIRFIELD FREQUENCIES WITHIN 60 NM</h3>` + table(["ICAO", "AERODROME", "UNIT", "MHz"], rows || empty(4, "No listed frequencies nearby."), "cmBody") +
          `<div class="note">Community data; may be out of date. Tap an airfield to search LiveATC for it. Monitor with your own receiver where lawful.</div>`;
      } else h += `<div class="item">Loading frequency data…</div>`;
      h += `<h3>RADIO DESK - SAVED STATIONS</h3>` + prefs.radio.map((r, i) => `<div class="item"><b>${esc(r.name)}</b> <small>${esc(r.url)}</small><br><small>${esc(r.notes || "")}</small>
          <div class="row"><button data-open="${i}">OPEN ↗</button><button data-del="${i}">DELETE</button></div></div>`).join("") +
        `<h3>ADD STATION</h3><div class="row"><input type="text" id="rdN" placeholder="Name"></div><div class="row"><input type="text" id="rdU" placeholder="https://…"></div>
        <div class="row"><input type="text" id="rdT" placeholder="Notes"><button id="rdAdd">SAVE</button></div>
        <div class="note">Links open in your browser. Audio streams are provided by third parties under their own terms.</div>`;
      return h;
    },
    bind() {
      const b = $("#cmBody"); if (b) b.onclick = e => { const tr = e.target.closest("tr[data-k]"); if (tr) openUrl("https://www.liveatc.net/search/?icao=" + encodeURIComponent(tr.dataset.k)); };
      page.querySelectorAll("[data-open]").forEach(x => x.onclick = () => openUrl(prefs.radio[+x.dataset.open].url));
      page.querySelectorAll("[data-del]").forEach(x => x.onclick = () => { prefs.radio.splice(+x.dataset.del, 1); M.savePrefs(); render(); });
      $("#rdAdd").onclick = () => { const n = $("#rdN").value.trim(), u = $("#rdU").value.trim();
        if (!n || !/^https?:\/\//i.test(u)) { M.toast("Enter a name and an http(s) link", "#f2b632", 2500); return; }
        prefs.radio.push({ name: n, url: u, notes: $("#rdT").value.trim() }); M.savePrefs(); render(); };
    },
  };

  /* ================================================================ 13 CIS - link diagnostics */
  const CIS_TESTS = [["ADS-B LOL", "https://api.adsb.lol/v2/point/52.3/-0.8/1"], ["ADS-B FI", "https://opendata.adsb.fi/api/v2/lat/52.3/lon/-0.8/dist/1"],
    ["NOAA SWPC", "https://services.swpc.noaa.gov/products/noaa-scales.json"], ["CELESTRAK", "https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=tle"],
    ["AVWX", "https://aviationweather.gov/api/data/metar?ids=EGLL&format=json"], ["OPEN-METEO", "https://api.open-meteo.com/v1/forecast?latitude=52&longitude=0&current=temperature_2m"],
    ["GEOCODER", "https://geocoding-api.open-meteo.com/v1/search?count=1&name=London"], ["USGS", "https://earthquake.usgs.gov/fdsnws/event/1/version"],
    ["GDACS", "https://www.gdacs.org/xml/rss.xml"], ["EA FLOODS", "https://environment.data.gov.uk/flood-monitoring/id/floods?_limit=1"],
    ["BBC RSS", "https://feeds.bbci.co.uk/news/uk/rss.xml"], ["ADSBDB", "https://api.adsbdb.com/v0/aircraft/400A0F"], ["PLANESPOTTERS", "https://api.planespotters.net/pub/photos/hex/400a0f"]];
  let cis = { res: {}, busy: false, at: 0 };
  async function runCis() {
    cis = { res: {}, busy: true, at: 0 }; render();
    await Promise.all(CIS_TESTS.map(async ([n, u]) => {
      const t0 = performance.now();
      try { const r = await fetch("/proxy?u=" + encodeURIComponent(u), { cache: "no-store" }); await r.arrayBuffer(); cis.res[n] = { code: r.status, ms: Math.round(performance.now() - t0) }; }
      catch (e) { cis.res[n] = { code: 0, ms: Math.round(performance.now() - t0), e: String(e.message || e) }; }
      if (TAB === "CIS") render();
    }));
    cis.busy = false; cis.at = Date.now(); render();
  }
  PAGES.CIS = {
    render() {
      const c = navigator.connection || {};
      const rows = CIS_TESTS.map(([n, u]) => { const r = cis.res[n]; const ok = r && r.code >= 200 && r.code < 400;
        return `<tr><td>${n}</td><td>${esc(new URL(u).host)}</td><td style="color:${!r ? "var(--dim)" : ok ? "var(--green)" : "var(--red)"}">${!r ? (cis.busy ? "…" : "-") : r.code || "FAIL"}</td><td>${r ? r.ms + " ms" : ""}</td></tr>`; }).join("");
      return head("COMMUNICATION & INFORMATION SYSTEMS", `Link checks to every data source the app uses // ${cis.busy ? "RUNNING…" : cis.at ? "Last run " + ago(cis.at) : "not run"}`, `<button id="cisRun">RUN CHECKS</button>`) +
        table(["SERVICE", "HOST", "HTTP", "LATENCY"], rows) +
        `<h3>THIS DEVICE</h3><div class="kv"><div class="k">ONLINE</div><div class="v">${navigator.onLine ? "YES" : "NO"}</div>
        <div class="k">LINK</div><div class="v">${esc(c.effectiveType || "unknown")}${c.downlink ? " // ~" + c.downlink + " Mb/s" : ""}${c.rtt ? " // RTT " + c.rtt + " ms" : ""}</div>
        <div class="k">SCREEN</div><div class="v">${screen.width}x${screen.height} @${devicePixelRatio}x // view ${innerWidth}x${innerHeight}</div>
        <div class="k">ENGINE</div><div class="v">${esc((navigator.userAgent.match(/Chrome\/[\d.]+/) || ["?"])[0])}</div></div>
        <div class="note">Checks go only to the public services listed above, through the app's own proxy. No scanning of other hosts.</div>`;
    },
    bind() { $("#cisRun").onclick = runCis; },
  };

  /* ================================================================ 14 SENSORS - feed health, diagnostics, attribution */
  PAGES.SENSORS = {
    render() {
      const F = Object.values(API.feeds);
      const rows = F.map(f => `<tr><td>${esc(f.n)}</td><td style="color:${f.ok === true ? "var(--green)" : f.ok === false ? "var(--red)" : "var(--dim)"}">${f.ok === true ? "OK" : f.ok === false ? "FAIL" : "STBY"}</td><td>${f.c || ""}</td><td>${esc(f.e || "")}</td></tr>`).join("");
      let used = 0; try { for (const k in localStorage) if (localStorage.hasOwnProperty(k)) used += (localStorage[k] || "").length; } catch (e) {}
      return head("SENSOR & FEED HEALTH", `${F.filter(f => f.ok).length}/${F.length} feeds OK`) + table(["FEED", "STATE", "COUNT", "NOTE"], rows, "senBody") +
        `<h3>DIAGNOSTICS</h3><div class="kv"><div class="k">VERSION</div><div class="v">Fire Control ${VERSION} (Sky Control 1.13 base)</div>
        <div class="k">SITE</div><div class="v">${esc(site.label)} ${site.lat.toFixed(4)} ${site.lon.toFixed(4)} (${API.siteMode() === "gps" ? "GPS" : "FIXED"})</div>
        <div class="k">PICTURE</div><div class="v">${counts.trk || 0} tracks, ${counts.mil || 0} mil, ${counts.emg || 0} emg, range ${range} NM</div>
        <div class="k">SPACE</div><div class="v">${TLE.sats.length} objects loaded</div>
        <div class="k">ALARMS</div><div class="v">${M.alarms.length} this session</div>
        <div class="k">STORAGE</div><div class="v">${Math.round(used / 1024)} KB local</div></div>
        <div class="row"><button id="senCopy">COPY DIAGNOSTICS</button><button id="senTle">CLEAR SATELLITE CACHE</button><button id="senReset" style="border-color:var(--red)">RESET ALL SETTINGS</button></div>
        <h3>DATA SOURCES & ATTRIBUTION</h3><div class="note" style="color:var(--txt2)">ADS-B / MLAT: adsb.lol (ODbL) and adsb.fi. Registry and routes: adsbdb.com. Photos: planespotters.net or airport-data.com via adsbdb (credited per photo).
        Satellites: CelesTrak. Space weather: NOAA SWPC. Weather: Open-Meteo (CC BY 4.0), aviationweather.gov. Earthquakes: USGS. Disasters: GDACS.
        Floods: Environment Agency (OGL). News: BBC, gov.uk (OGL). AIS: aisstream.io. Map and airspace: Natural Earth, OurAirports, UK AIP via YAIXM.</div>`;
    },
    bind() {
      $("#senCopy").onclick = () => { const txt = `Fire Control ${VERSION}\nsite ${site.label} ${site.lat} ${site.lon}\n` + Object.values(API.feeds).map(f => `${f.n}: ${f.ok} ${f.c || ""} ${f.e || ""}`).join("\n");
        (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => M.toast("Diagnostics copied", "var(--cyan)", 2000), () => M.toast("Copy not available", "#f2b632", 2000)); };
      $("#senTle").onclick = () => { try { localStorage.removeItem("fc_tle"); } catch (e) {} M.toast("Satellite cache cleared - reloads on the SPACE tab", "var(--cyan)", 2500); };
      $("#senReset").onclick = () => { if (this._arm) { try { localStorage.clear(); } catch (e) {} location.reload(); } else { this._arm = true; M.toast("Tap RESET again to confirm: site, alarms rules, AIS key and saved stations will be cleared", "var(--red)", 4000); setTimeout(() => this._arm = false, 4000); } };
    },
    live() { const b = $("#senBody"); if (b) render(); },
  };

  /* ================================================================ 15 SOP / CONFIG */
  let geoResults = [];
  PAGES.CONFIG = {
    render() {
      const s = API.site(), mode = API.siteMode();
      return head("SOP / CONFIG", `Fire Control ${VERSION}`) +
        `<h3>SITE / LOCATION</h3>
        <div class="item"><b style="color:#fff">${esc(s.label)}</b><br><small>${s.lat.toFixed(4)} ${s.lon.toFixed(4)} // ${mode === "gps" ? "FOLLOWING GPS" : "FIXED SITE"}</small></div>
        <div class="row"><button id="cGps">◎ USE MY LOCATION</button><button id="cDef">SYWELL (DEFAULT)</button></div>
        <div class="row"><input type="text" id="cQ" placeholder="Search a town, postcode area or airfield…" autocomplete="off"><button id="cGo">SEARCH</button></div>
        <div id="cRes">${geoResults.map((r, i) => `<div class="item" data-i="${i}"><b>${esc(r.label)}</b><br><small>${esc(r.sub)} // ${r.lat.toFixed(3)} ${r.lon.toFixed(3)}</small></div>`).join("")}</div>
        <div class="row"><input type="number" id="cLat" step="0.0001" placeholder="Lat" inputmode="decimal"><input type="number" id="cLon" step="0.0001" placeholder="Lon" inputmode="decimal"><button id="cSet">SET</button></div>
        <h3>ALARM RULES</h3>${ruleSwitches()}
        <h3>DISPLAY</h3><div class="row">${[["labels", "LABELS"], ["trails", "TRAILS"], ["phosphor", "PHOSPHOR"], ["sweepOn", "ANTENNA"], ["horizon", "RADAR HORIZON"], ["airspace", "AIRSPACE"], ["ships", "AIS SHIPS"]]
          .map(([k, l]) => `<button data-opt="${k}" class="${opts[k] !== false ? "on" : ""}">${l}</button>`).join("")}</div>
        <h3>AIS (RMP TAB)</h3><div class="row"><input type="password" id="cAis" placeholder="${prefs.aisKey ? "Key saved - enter a new one to replace" : "aisstream.io API key"}" autocomplete="off"><button id="cAisSave">SAVE</button>${prefs.aisKey ? `<button id="cAisClr">CLEAR</button>` : ""}</div>
        <div class="note">The key is stored only on this phone and sent only to aisstream.io.</div>
        <h3>TYPE WATCH (ICAO TYPE CODES)</h3><textarea id="cTw">${esc((prefs.typeWatch || []).join(", "))}</textarea>
        <div class="row"><button id="cTwSave">SAVE LIST</button><button id="cTwDef">DEFAULTS</button></div>
        <h3>ABOUT</h3><div class="note" style="color:var(--txt2)">Fire Control ${VERSION} for Android, built on the Sky Control 1.13 console with the same 15 tabs as the desktop Fire Control.
        Open-source data only: not a MOD or RAF system and not for operational or air-safety use. The FIRE CONTROL tab is an exercise trainer:
        every threat in it is synthetic and marked EXER, weapon data is notional, and live tracks can never be engaged.</div>`;
    },
    bind() {
      bindPrefs();
      $("#cGps").onclick = () => { M.toast("Getting a GPS fix…", "var(--cyan)", 2500); API.gps().then(render).catch(e => M.toast("No GPS fix: " + esc(e.message || "permission denied"), "var(--red)")); };
      $("#cDef").onclick = () => { API.setSite({ label: "Sywell EGBK", lat: 52.3053, lon: -0.7931 }, "fixed"); render(); };
      const go = async () => { const q = $("#cQ").value.trim(); if (!q) return; try { geoResults = await API.geocode(q); if (!geoResults.length) M.toast("No places found", "#f2b632", 2500); } catch (e) { M.toast("Search failed: " + esc(e.message), "var(--red)"); } render(); };
      $("#cGo").onclick = go; $("#cQ").onkeydown = e => { if (e.key === "Enter") go(); };
      $("#cRes").onclick = e => { const it = e.target.closest("[data-i]"); if (!it) return; API.setSite(geoResults[+it.dataset.i], "fixed"); geoResults = []; render(); };
      $("#cSet").onclick = () => { const la = parseFloat($("#cLat").value), lo = parseFloat($("#cLon").value);
        if (!(Math.abs(la) <= 90 && Math.abs(lo) <= 180)) { M.toast("Enter a valid latitude and longitude", "#f2b632", 2500); return; }
        API.setSite({ label: la.toFixed(3) + " " + lo.toFixed(3), lat: la, lon: lo }, "fixed"); render(); };
      page.querySelectorAll("[data-opt]").forEach(b => b.onclick = () => { const k = b.dataset.opt; opts[k] = opts[k] === false ? true : !opts[k];
        if (k === "airspace" || k === "ships") { prefs[k] = opts[k]; M.savePrefs(); } b.classList.toggle("on", opts[k] !== false); });
      $("#cAisSave").onclick = () => { const k = $("#cAis").value.trim(); if (k.length < 20) { M.toast("That doesn't look like an aisstream.io key", "#f2b632", 2500); return; }
        prefs.aisKey = k; M.savePrefs(); aisStop(); ships.clear(); M.toast("AIS key saved", "var(--cyan)", 2000); render(); };
      const clr = $("#cAisClr"); if (clr) clr.onclick = () => { delete prefs.aisKey; M.savePrefs(); aisStop(); ships.clear(); feed("AIS").ok = null; render(); };
      $("#cTwSave").onclick = () => { prefs.typeWatch = $("#cTw").value.toUpperCase().split(/[\s,;]+/).filter(Boolean); M.savePrefs(); M.toast(prefs.typeWatch.length + " types watched", "var(--cyan)", 2000); };
      $("#cTwDef").onclick = () => { prefs.typeWatch = DEFAULT_TYPE_WATCH.slice(); M.savePrefs(); render(); };
    },
  };

  // deep-link / test hook: #TAB=RAP etc.
  const m = (location.hash || "").match(/TAB=([A-Z]+)/i);
  if (m) setTimeout(() => window.__gotoTab(m[1].toUpperCase()), 200);
  API.onSite(() => { for (const k in D) D[k].at = 0; if (PAGES[TAB]) { render(); if (PAGES[TAB].load) PAGES[TAB].load(true); } });
  show(); setFoot();
})();
