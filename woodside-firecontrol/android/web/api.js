/* Fire Control (Android) - in-app replacement for the Sky Control web server's /api/* endpoints.
   Public feeds are fetched through the app's native proxy (/proxy?u=...), which only allows the hosts listed in
   MainActivity.ALLOWED, because the feeds don't send CORS headers. */
(function () {
  "use strict";
  const DEFAULT_SITE = { label: "Sywell EGBK", lat: 52.3053, lon: -0.7931 };
  const D2R = Math.PI / 180;
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  };
  let site = store.get("fc_site", DEFAULT_SITE);
  let range = store.get("fc_range", 80);
  const started = Date.now() / 1000;
  const feeds = { "ADS-B LOL": { n: "ADS-B LOL", ok: null, c: 0, e: "" }, "ADS-B FI": { n: "ADS-B FI", ok: null, c: 0, e: "standby" },
                  "SWPC": { n: "SWPC", ok: null, c: 0, e: "" }, "CELESTRAK": { n: "CELESTRAK", ok: null, c: 0, e: "" },
                  "GPS": { n: "GPS", ok: null, c: 0, e: "" } };

  function proxy(url, timeoutMs) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), timeoutMs || 20000);
    return fetch("/proxy?u=" + encodeURIComponent(url), { cache: "no-store", signal: ctl.signal })
      .then(r => { clearTimeout(t); if (!r.ok) throw new Error("HTTP " + r.status); return r; });
  }
  const pjson = (u, t) => proxy(u, t).then(r => r.json());
  const ptext = (u, t) => proxy(u, t).then(r => r.text());

  function gc(la1, lo1, la2, lo2) {         // great-circle distance (NM) and bearing (deg)
    const p1 = la1 * D2R, p2 = la2 * D2R, dl = (lo2 - lo1) * D2R;
    const a = Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
    const d = 2 * 3440.065 * Math.asin(Math.min(1, Math.sqrt(a)));
    const b = (Math.atan2(Math.sin(dl) * Math.cos(p2), Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl)) / D2R + 360) % 360;
    return [d, b];
  }

  /* ---------------- site: GPS (default) or a fixed place chosen in the menu */
  const siteListeners = [];
  function setSite(s, mode) {
    site = { label: String(s.label || "SITE").slice(0, 24).toUpperCase(), lat: +(+s.lat).toFixed(4), lon: +(+s.lon).toFixed(4) };
    store.set("fc_site", site);
    if (mode) store.set("fc_sitemode", mode);
    mapCache = null; lastAc = []; lastFetch = 0;
    siteListeners.forEach(f => { try { f(site); } catch (e) {} });
  }
  function gps() {
    return new Promise((ok, fail) => {
      if (!navigator.geolocation) { Object.assign(feeds.GPS, { ok: false, e: "no GPS" }); fail(new Error("no GPS")); return; }
      navigator.geolocation.getCurrentPosition(p => {
        Object.assign(feeds.GPS, { ok: true, c: 1, e: "" });
        setSite({ label: "GPS FIX", lat: p.coords.latitude, lon: p.coords.longitude }, "gps"); ok(site);
      }, err => { Object.assign(feeds.GPS, { ok: false, e: "no fix - using " + site.label }); fail(err); },
      { timeout: 15000, maximumAge: 600000, enableHighAccuracy: false });
    });
  }
  if (store.get("fc_sitemode", "gps") === "gps") gps().catch(() => {});
  else Object.assign(feeds.GPS, { ok: null, e: "fixed site" });

  /* ---------------- picture (adsb.lol, adsb.fi fallback) */
  let lastAc = [], lastFetch = 0, inflight = null;
  function norm(a, now) {
    const altb = a.alt_baro, gnd = altb === "ground";
    const al = gnd ? 0 : (typeof altb === "number" ? altb : (typeof a.alt_geom === "number" ? a.alt_geom : null));
    const em = (a.emergency && a.emergency !== "none") || ["7500", "7600", "7700"].includes(a.squawk);
    const [rg, br] = gc(site.lat, site.lon, a.lat, a.lon);
    const typ = a.type || "";
    return {
      hx: a.hex, f: (a.flight || "").trim(), r: a.r || "", ty: a.t || "", al: al == null ? null : Math.round(al),
      gs: a.gs == null ? null : Math.round(a.gs), tr: a.track == null ? (a.true_heading == null ? null : Math.round(a.true_heading)) : Math.round(a.track),
      vr: a.baro_rate == null ? (a.geom_rate == null ? null : Math.round(a.geom_rate)) : Math.round(a.baro_rate),
      sq: a.squawk || "", ca: a.category || "", ml: (a.dbFlags & 1) ? 1 : 0, em: em ? 1 : 0, wa: 0, tw: 0,
      gnd: gnd ? 1 : 0, st: (a.seen_pos || 0) > 30 ? 1 : 0, la: +a.lat.toFixed(5), lo: +a.lon.toFixed(5),
      pt: +(now - (a.seen_pos || 0)).toFixed(1), rg: +rg.toFixed(1), br: Math.round(br),
      src: typ.startsWith("mlat") ? "MLAT" : typ.startsWith("tisb") ? "TIS-B" : typ.startsWith("adsr") ? "ADS-R" : typ.startsWith("mode_s") ? "MODE-S" : "ADS-B",
    };
  }
  async function pull() {
    const r = Math.max(1, Math.min(250, Math.ceil(range * 1.1)));
    const now = Date.now() / 1000;
    const tries = [["ADS-B LOL", `https://api.adsb.lol/v2/point/${site.lat.toFixed(4)}/${site.lon.toFixed(4)}/${r}`],
                   ["ADS-B FI", `https://opendata.adsb.fi/api/v2/lat/${site.lat.toFixed(4)}/lon/${site.lon.toFixed(4)}/dist/${r}`]];
    for (const [name, url] of tries) {
      try {
        const d = await pjson(url, 15000);
        const ac = (d.ac || d.aircraft || []).filter(a => a.lat != null && a.lon != null);
        lastAc = ac.map(a => norm(a, now)).filter(t => t.rg <= range * 1.05);
        Object.assign(feeds[name], { ok: true, c: lastAc.length, e: "" });
        if (name === "ADS-B LOL") Object.assign(feeds["ADS-B FI"], { ok: null, c: 0, e: "standby" });
        return;
      } catch (e) { Object.assign(feeds[name], { ok: false, c: 0, e: String(e.message || e).slice(0, 30) }); }
    }
    lastFetch = Date.now() + 15000;   // every source failed (often HTTP 429 rate limiting): back off before retrying
  }
  async function picture() {
    const now = Date.now();
    if (!inflight && now - lastFetch > 5000) {
      lastFetch = now;
      inflight = pull().finally(() => { inflight = null; });
      if (!lastAc.length) await inflight;
    }
    const tr = lastAc;
    return {
      site, range, now: now / 1000, tracks: tr, ships: [],
      counts: { trk: tr.length, air: tr.filter(t => !t.gnd).length, mil: tr.filter(t => t.ml).length, emg: tr.filter(t => t.em).length },
      feeds: Object.values(feeds), sweep_rpm: 12, uptime: Math.round(now / 1000 - started),
    };
  }

  /* ---------------- map (bundled geo.json, filtered like the server's map_payload) */
  let geo = null, mapCache = null, mapKey = "";
  async function map() {
    if (!geo) geo = await fetch("geo.json").then(r => r.json());
    const key = site.lat.toFixed(4) + "," + site.lon.toFixed(4) + "," + range;
    if (mapCache && mapKey === key) return mapCache;
    const reach = range + 160, la0 = site.lat, lo0 = site.lon, rg = geo.region;
    const inEu = rg[1] <= la0 && la0 <= rg[3] && rg[0] <= lo0 && lo0 <= rg[2];
    const near = l => gc(la0, lo0, (l[0] + l[1]) / 2, (l[2] + l[3]) / 2)[0] < reach + 500;
    const flat = ls => ls.filter(near).map(l => l[4]);
    mapCache = {
      ready: true, site, range,
      coast: flat(inEu ? geo.coast_eu : geo.coast_world), border: inEu ? flat(geo.border_eu) : [],
      airports: geo.airports.filter(a => gc(la0, lo0, a[1], a[2])[0] <= reach),
      runways: geo.runways.filter(w => gc(la0, lo0, w[0], w[1])[0] <= Math.min(reach, 160)),
      airspace: geo.airspace.filter(v => gc(la0, lo0, v[5], v[6])[0] <= range + 30).map(v => v.slice(0, 5)),
    };
    mapKey = key;
    return mapCache;
  }

  /* ---------------- space weather (NOAA SWPC) */
  async function weather() {
    const out = {};
    try {
      const d = await pjson("https://services.swpc.noaa.gov/products/noaa-scales.json");
      const cur = d["0"] || {};
      for (const k of ["R", "S", "G"]) { const v = cur[k] || {}; out[k] = { scale: String(v.Scale ?? ""), text: String(v.Text ?? "") }; }
      const kp = await pjson("https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json");
      const last = Array.isArray(kp) && kp.length ? kp[kp.length - 1] : null;
      if (last && !Array.isArray(last)) { out.kp = +last.Kp; out.kp_time = last.time_tag; }
      else if (last) { out.kp = +last[1]; out.kp_time = last[0]; }
      Object.assign(feeds.SWPC, { ok: true, c: 1, e: "" });
    } catch (e) { Object.assign(feeds.SWPC, { ok: false, e: String(e.message || e).slice(0, 30) }); }
    return { wx: null, metars: [], tafs: [], spacewx: out, site };
  }

  /* ---------------- satellite elements (CelesTrak), cached 2 h */
  const GROUPS = ["stations", "visual", "military", "science"];
  function parseTle(text) {
    const L = text.split(/\r?\n/).map(s => s.trimEnd()).filter(s => s.trim());
    const out = [];
    for (let i = 0; i + 2 < L.length;) {
      if (L[i + 1].startsWith("1 ") && L[i + 2].startsWith("2 ")) { out.push([L[i].trim().slice(0, 32), L[i + 1].slice(0, 70), L[i + 2].slice(0, 70)]); i += 3; }
      else i++;
    }
    return out;
  }
  async function tle() {
    const c = store.get("fc_tle", null), now = Date.now() / 1000;
    if (c && now - c.at < 7200) return { groups: c.groups, fetched: c.at, cached: true };
    const groups = {};
    let n = 0;
    for (const g of GROUPS) {
      try { groups[g] = parseTle(await ptext(`https://celestrak.org/NORAD/elements/gp.php?GROUP=${g}&FORMAT=tle`, 25000)).slice(0, 220); n += groups[g].length; }
      catch (e) { groups[g] = (c && c.groups[g]) || []; feeds.CELESTRAK.e = String(e.message || e).slice(0, 30); }
    }
    Object.assign(feeds.CELESTRAK, { ok: n > 0, c: n });
    if (n) store.set("fc_tle", { at: now, groups });
    return { groups, fetched: now, cached: false };
  }

  /* ---------------- extras for the mobile layer */
  async function milGlobal() {
    const d = await pjson("https://api.adsb.lol/v2/mil", 25000);
    const now = Date.now() / 1000;
    return (d.ac || []).map(a => {
      const has = a.lat != null && a.lon != null;
      const g = has ? gc(site.lat, site.lon, a.lat, a.lon) : [null, null];
      const altb = a.alt_baro;
      return { hx: a.hex, f: (a.flight || "").trim(), r: a.r || "", ty: a.t || "", sq: a.squawk || "",
        al: altb === "ground" ? 0 : (typeof altb === "number" ? altb : null), gnd: altb === "ground",
        gs: a.gs == null ? null : Math.round(a.gs), la: has ? a.lat : null, lo: has ? a.lon : null,
        d: g[0] == null ? null : Math.round(g[0]), b: g[1] == null ? null : Math.round(g[1]), age: a.seen_pos };
    }).sort((x, y) => (x.d ?? 9e9) - (y.d ?? 9e9));
  }
  async function metars() {
    const dLa = 1.6, dLo = 1.6 / Math.max(0.2, Math.cos(site.lat * D2R));
    const bb = [site.lat - dLa, site.lon - dLo, site.lat + dLa, site.lon + dLo].map(v => v.toFixed(2)).join(",");
    const d = await pjson("https://aviationweather.gov/api/data/metar?format=json&bbox=" + bb, 20000);
    return (Array.isArray(d) ? d : []).map(m => ({ id: m.icaoId, name: m.name || "", raw: m.rawOb || "", cat: m.fltCat || "",
      d: Math.round(gc(site.lat, site.lon, m.lat, m.lon)[0]) })).sort((a, b) => a.d - b.d).slice(0, 6);
  }
  async function geocode(q) {
    const d = await pjson("https://geocoding-api.open-meteo.com/v1/search?count=8&language=en&format=json&name=" + encodeURIComponent(q));
    return (d.results || []).map(r => ({ label: r.name, sub: [r.admin1, r.country].filter(Boolean).join(", "), lat: r.latitude, lon: r.longitude }));
  }
  window.__fc = { setSite, gps, site: () => site, onSite: f => siteListeners.push(f), milGlobal, metars, geocode,
                  siteMode: () => store.get("fc_sitemode", "gps"), store, gc, pjson, ptext, feeds };

  window.__api = async function (path) {
    const u = new URL(path, location.href), p = u.pathname;
    if (p === "/api/picture") return picture();
    if (p === "/api/map") return map();
    if (p === "/api/weather") return weather();
    if (p === "/api/tle") return tle();
    if (p === "/api/config") {
      const r = parseInt(u.searchParams.get("range"), 10);
      if (r) { range = Math.max(5, Math.min(250, r)); store.set("fc_range", range); mapCache = null; lastFetch = 0; }
      return { ok: true, range };
    }
    throw new Error("unknown api " + p);
  };
})();
