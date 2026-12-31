/* Fire Control MOBILE - phone layer on top of the FSC console.
   - bottom sheet for the track store / inspector / fire control / space panels
   - FIRE CONTROL exercise engine (port of the desktop Fire Control 1.0 module): synthetic, EXER-marked threats only.
     Live tracks are never engageable.
   - pinch-zoom range, large touch targets, back button, alerts (emergency squawks, new military contacts)
   - the full desktop tab set (PPI ... SOP / CONFIG) is built by tabs.js */
(function () {
  "use strict";
  const $ = s => document.querySelector(s);
  const API = window.__fc;
  const PHONE = () => innerWidth <= 820;
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const prefs = Object.assign({ alertEmg: true, alertMil: true, vibrate: true }, API.store.get("fc_prefs", {}));
  const savePrefs = () => API.store.set("fc_prefs", prefs);

  /* ================================================================ styles */
  const css = document.createElement("style");
  css.textContent = `
  #app{grid-template-columns:minmax(0,1fr)} #app>*{min-width:0} header{overflow:hidden}
  .sidein{display:flex;flex-direction:column;flex:1;min-height:0;overflow:hidden}
  .grab{display:none}
  #fab,#menuBtn{font-weight:700;letter-spacing:.04em}
  #menuBtn{background:var(--panel);border:1px solid var(--line2);color:var(--txt);font-size:16px;padding:4px 10px;margin-left:6px}
  #fab{display:none}
  #toasts{position:fixed;left:8px;right:8px;top:8px;z-index:60;display:flex;flex-direction:column;gap:6px;pointer-events:none}
  .toast{background:rgba(13,22,34,.96);border:1px solid var(--line2);border-left:4px solid var(--amber);padding:8px 10px;font-size:12px;
    color:#fff;box-shadow:0 4px 18px rgba(0,0,0,.5);animation:tin .2s ease-out;pointer-events:auto}
  @keyframes tin{from{transform:translateY(-12px);opacity:0}to{transform:none;opacity:1}}
  .pg h3{margin:14px 0 6px;color:var(--amber);font-size:12px;letter-spacing:.08em}
  .pg .row{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:4px 0}
  .pg input[type=text]{flex:1;min-width:0;background:#08111b;border:1px solid var(--line2);color:#fff;font:inherit;font-size:14px;padding:8px}
  .pg button{padding:8px 10px;font-size:12px}
  .pg .item{padding:8px;border:1px solid var(--line);margin:4px 0;background:var(--panel2)}
  .pg .item small{color:var(--dim)}
  .pg label.sw{display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid var(--line)}
  .pg .met{font-size:11px;color:#dfeefa;padding:6px 8px;border-bottom:1px solid var(--line)}
  .fcbar{display:flex;gap:4px;flex-wrap:wrap;margin:4px 0}
  .fcbar button{flex:1;padding:7px 4px}
  .seg button.on{background:var(--line2);border-color:var(--cyan);color:#fff}
  .fclog{font-size:10px;max-height:150px;overflow:auto;background:#060c13;border:1px solid var(--line);padding:4px 6px;margin-top:6px}
  .fclog div{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .mag{display:grid;grid-template-columns:auto 1fr auto;gap:2px 8px;font-size:11px;margin:4px 0}
  .bar{height:6px;background:#0a1520;border:1px solid var(--line);align-self:center}
  .bar i{display:block;height:100%}
  .exnote{color:#ff6a00;font-size:10px;font-weight:700;letter-spacing:.05em}
  #splash{position:fixed;inset:0;z-index:70;background:#070c13;display:flex;flex-direction:column;align-items:center;justify-content:center;
    gap:10px;transition:opacity .4s}
  #splash .t{font-size:26px;font-weight:700;color:#f4f9fc;letter-spacing:.08em}
  #splash .s{font-size:11px;color:var(--txt2)}
  #splash .ring{width:120px;height:120px;border-radius:50%;border:2px solid #1f6b45;position:relative;overflow:hidden}
  #splash .ring:after{content:"";position:absolute;left:50%;top:50%;width:60px;height:2px;background:#3dff7a;transform-origin:0 0;animation:sw 1.4s linear infinite}
  @keyframes sw{to{transform:rotate(360deg)}}
  @media (max-width:820px){
    canvas{touch-action:none}
    .side{display:flex!important;position:fixed;left:0;right:0;bottom:0;height:66vh;z-index:30;border-left:0;border-top:1px solid var(--line2);
      box-shadow:0 -8px 24px rgba(0,0,0,.55);transform:translateY(100%);transition:transform .22s ease-out;border-radius:10px 10px 0 0}
    body.sheet-peek .side{transform:translateY(calc(100% - 230px))}
    body.sheet-open .side{transform:none}
    .grab{display:flex;justify-content:center;align-items:center;height:26px;flex:none;cursor:grab;touch-action:none}
    .grab:before{content:"";width:46px;height:5px;border-radius:3px;background:var(--line2)}
    #fab{display:block;position:fixed;right:12px;bottom:calc(env(safe-area-inset-bottom) + 64px);z-index:25;padding:11px 14px;
      background:#123049;border:1px solid var(--cyan);color:#fff;font-size:12px;border-radius:22px;box-shadow:0 4px 14px rgba(0,0,0,.5)}
    body.sheet-open #fab,body.sheet-peek #fab{display:none}
    .inspector{max-height:none}
    td{padding:6px 6px} th{padding:6px}
    .ins-cs{font-size:20px}
  }`;
  document.head.appendChild(css);

  /* ================================================================ DOM: sheet wrapper, FAB, menu, toasts, splash */
  const oldSide = $("#side");
  oldSide.id = "sideWrap";
  oldSide.innerHTML = `<div class="grab" id="grab"></div><div id="side" class="sidein"></div>`;
  const fab = document.createElement("button"); fab.id = "fab"; document.body.appendChild(fab);
  const toasts = document.createElement("div"); toasts.id = "toasts"; document.body.appendChild(toasts);
  const mb = document.createElement("button"); mb.id = "menuBtn"; mb.textContent = "☰"; mb.title = "Menu";
  $(".clock").after(mb);
  const splash = document.createElement("div"); splash.id = "splash";
  splash.innerHTML = `<div class="ring"></div><div class="t">FIRE CONTROL</div><div class="s">ACQUIRING PICTURE…</div>`;
  document.body.appendChild(splash);
  const tabbar = $("#tabbar");
  if (PHONE()) { const map = { PPI: "PPI", EXERCISE: "FIRE CTL", SPACE: "SPACE", MIL: "MIL" }; tabbar.querySelectorAll(".tab").forEach(t => t.textContent = map[t.dataset.tab]); }
  else tabbar.querySelector('[data-tab="EXERCISE"]').textContent = "02 FIRE CTL";

  function toast(msg, col, ms) {
    const d = document.createElement("div"); d.className = "toast"; d.style.borderLeftColor = col || "var(--amber)"; d.innerHTML = msg;
    toasts.appendChild(d); while (toasts.children.length > 3) toasts.firstChild.remove();
    d.onclick = () => d.remove(); setTimeout(() => d.remove(), ms || 5000);
  }
  function buzz(p) { if (prefs.vibrate) try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} }
  window.__toast = toast;
  /* alarm log (ALARMS tab) */
  const alarms = [];
  function alarm(lvl, kind, trk, detail) {
    const d = new Date();
    alarms.unshift({ t: d, lvl, kind, trk: trk || "", detail });
    if (alarms.length > 300) alarms.pop();
    if (prefs.sound && (lvl === "FLASH" || lvl === "IMMEDIATE")) beep(lvl === "FLASH" ? 880 : 660);
  }
  let actx = null;
  function beep(f) { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); const o = actx.createOscillator(), g = actx.createGain();
    o.frequency.value = f; g.gain.value = 0.08; o.connect(g); g.connect(actx.destination); o.start(); o.stop(actx.currentTime + 0.18); } catch (e) {} }

  /* ================================================================ sheet */
  let sheet = "closed";
  function setSheet(s) { sheet = s; document.body.classList.toggle("sheet-peek", s === "peek"); document.body.classList.toggle("sheet-open", s === "open"); }
  const grab = $("#grab");
  let gy0 = null;
  grab.addEventListener("pointerdown", e => { gy0 = e.clientY; grab.setPointerCapture(e.pointerId); });
  grab.addEventListener("pointerup", e => {
    if (gy0 == null) return; const dy = e.clientY - gy0; gy0 = null;
    if (Math.abs(dy) < 8) setSheet(sheet === "open" ? "peek" : "open");
    else if (dy < 0) setSheet("open");
    else setSheet(sheet === "open" ? "peek" : "closed");
  });
  function fabText() {
    if (TAB === "EXERCISE") return FC.running ? "◎ FIRE CONTROL" : "▶ START EXERCISE";
    if (TAB === "SPACE") return "◷ PASSES";
    if (TAB === "MIL") return "✈ MIL LIST " + (MIL.list ? MIL.list.length : "");
    return "☰ TRACKS " + (counts.trk || 0);
  }
  fab.onclick = () => setSheet("open");
  setInterval(() => { fab.textContent = fabText(); }, 1000);

  /* ================================================================ FIRE CONTROL engine (exercise threats only) */
  const WEAPONS = {
    LR: { name: "LONG RANGE SAM", short: "LRSAM", rmax: 65, rmin: 3, hmin: 50, hmax: 82000, speed: 2400, pk: 0.78, stock: 16, chan: 4, cycle: 5, col: "#f2b632" },
    MR: { name: "MEDIUM RANGE SAM", short: "MRSAM", rmax: 24, rmin: 0.6, hmin: 15, hmax: 35000, speed: 2000, pk: 0.82, stock: 24, chan: 6, cycle: 2.5, col: "#6fd0ff" },
    PD: { name: "POINT DEFENCE GUN", short: "CIWS", rmax: 1.6, rmin: 0.05, hmin: 0, hmax: 10000, speed: 0, pk: 0.45, stock: 30, chan: 1, cycle: 1.5, col: "#ff7aa8" },
  };
  const THREATS = {
    FTR: { name: "FIGHTER", gs: 520, alt: 26000, w: 0.65, sig: 1.0, pkf: 1.0 },
    BMR: { name: "BOMBER", gs: 470, alt: 33000, w: 0.75, sig: 1.4, pkf: 1.05 },
    CM: { name: "CRUISE MISSILE", gs: 480, alt: 150, w: 0.95, sig: 0.4, pkf: 0.9 },
    ASM: { name: "SUPERSONIC MISSILE", gs: 1350, alt: 120, w: 1.0, sig: 0.5, pkf: 0.8 },
    UAV: { name: "UAV", gs: 110, alt: 9000, w: 0.35, sig: 0.6, pkf: 1.1 },
  };
  const SCENARIOS = {
    "SINGLE TARGET": "One fighter inbound. Learn the loop: detect, classify, engage.",
    "FOUR-SHIP RAID": "Four fighters in trail on one axis.",
    "SEA-SKIMMER ATTACK": "Three low cruise missiles, then a supersonic follow-up. Radar horizon limits detection.",
    "UAV SWARM": "Eight slow drones. Magazine management matters.",
    "MIXED STRIKE": "Bombers release stand-off missiles and turn away under fighter cover.",
    "SATURATION": "Three axes at once. Cruise and supersonic missiles plus fighters.",
  };
  const ANT_FT = 60, ID_DELAY = 8;
  const horizon = alt => 1.23 * (Math.sqrt(ANT_FT) + Math.sqrt(Math.max(0, alt || 0)));
  function pip(px, py, vx, vy, vm) {
    const a = vx * vx + vy * vy - vm * vm, b = 2 * (px * vx + py * vy), c = px * px + py * py; let t;
    if (Math.abs(a) < 1e-12) { if (b >= 0) return null; t = -c / b; }
    else { const disc = b * b - 4 * a * c; if (disc < 0) return null; const rt = Math.sqrt(disc);
      const ts = [(-b - rt) / (2 * a), (-b + rt) / (2 * a)].filter(x => x > 0); if (!ts.length) return null; t = Math.min(...ts); }
    return [t, px + vx * t, py + vy * t];
  }
  const rnd = (a, b) => a + Math.random() * (b - a);
  const FC = {
    running: false, scen: "SINGLE TARGET", tSim: 0, threats: new Map(), missiles: [], splashes: [], seq: 0, mseq: 0,
    stock: {}, lastFire: {}, score: null, wcs: "TIGHT", doctrine: "SLS", rate: 1, log: [], leakFlash: 0, ended: "",
    resetScore() { this.score = { detected: 0, killed: 0, leakers: 0, hits: 0, misses: 0, fired: { LR: 0, MR: 0, PD: 0 } }; },
    replenish() { for (const k in WEAPONS) { this.stock[k] = WEAPONS[k].stock; this.lastFire[k] = -99; } },
    L(msg, col) { const d = new Date(); this.log.unshift({ t: String(d.getUTCHours()).padStart(2, "0") + String(d.getUTCMinutes()).padStart(2, "0") + String(d.getUTCSeconds()).padStart(2, "0") + "Z", msg, col: col || "#cfe2ef" }); if (this.log.length > 80) this.log.pop(); },
    start(name) {
      if (this.running) this.end(true);
      this.scen = name; this.running = true; this.tSim = 0; this.ended = "";
      this.threats.clear(); this.missiles = []; this.splashes = []; this.resetScore(); this.replenish();
      for (const hx of [...tracks.keys()]) if (tracks.get(hx).ex) tracks.delete(hx);
      const axis = rnd(0, 360), sp = this.spawn.bind(this);
      if (name === "SINGLE TARGET") sp("FTR", axis, 70, 0);
      else if (name === "FOUR-SHIP RAID") for (let i = 0; i < 4; i++) sp("FTR", axis + i * 4 - 6, 95 + i * 5, i * 6);
      else if (name === "SEA-SKIMMER ATTACK") { for (let i = 0; i < 3; i++) sp("CM", axis + i * 6 - 6, 60 + i * 4, i * 10); sp("ASM", axis + 20, 75, 40); }
      else if (name === "UAV SWARM") for (let i = 0; i < 8; i++) sp("UAV", axis + rnd(-25, 25), rnd(40, 55), i * 4);
      else if (name === "MIXED STRIKE") { for (let i = 0; i < 2; i++) sp("BMR", axis + i * 8, 110, i * 5, 2); for (let i = 0; i < 4; i++) sp("FTR", axis + i * 5 - 10, 100 + i * 3, i * 3); }
      else if (name === "SATURATION") { [axis, axis + 120, axis + 230].forEach((ax, j) => { for (let i = 0; i < 3; i++) sp("CM", ax + i * 5, 60 + i * 3, j * 6 + i * 4); sp("FTR", ax + 10, 95, j * 6); });
        sp("ASM", axis + 60, 80, 50); sp("ASM", axis + 180, 80, 70); }
      range = 120;
      this.L(`EXERCISE ${name} STARTED. THREAT AXIS ${String(Math.round(axis) % 360).padStart(3, "0")}. WCS ${this.wcs}.`, "#f2b632");
      toast(`<b style="color:#ff6a00">EXERCISE</b> ${esc(name)} started. Synthetic threats only.`, "#ff6a00");
      syncEX(); setFoot(); renderSide();
    },
    end(quiet) {
      const was = this.running;
      for (const th of this.threats.values()) tracks.delete(th.hx);
      this.threats.clear(); this.missiles = []; this.running = false;
      if (was && !quiet) { this.L("EXERCISE ENDED. " + this.scoreLine(), "#f2b632"); this.ended = this.scoreLine(); }
      syncEX(); setFoot(); renderSide();
    },
    spawn(kind, brg, rng, delay, release, x, y) {
      this.seq++; const sp = THREATS[kind];
      if (x == null) { x = Math.sin(brg * D2R) * rng; y = Math.cos(brg * D2R) * rng; }
      const th = { id: this.seq, hx: "ex" + String(this.seq).padStart(4, "0"), cs: "EXR" + String(this.seq).padStart(2, "0"), kind, x, y,
        alt: sp.alt * rnd(0.85, 1.1), gs: sp.gs * rnd(0.95, 1.05), trk: 0, alive: true, detected: false, start: delay || 0, det: null,
        status: "NOT DETECTED", release: release || 0, weave: rnd(0, 6.28), aim: [rnd(-0.3, 0.3), rnd(-0.3, 0.3)], ident: "UNK", outbound: false };
      this.threats.set(th.hx, th); return th;
    },
    step(dt) {
      this.tSim += dt;
      for (const th of [...this.threats.values()]) {
        if (!th.alive || this.tSim < th.start) continue;
        let r = Math.hypot(th.x, th.y), want;
        if (th.outbound) want = (Math.atan2(th.x, th.y) * R2D + 360) % 360;
        else { want = (Math.atan2(th.aim[0] - th.x, th.aim[1] - th.y) * R2D + 360) % 360;
          if ((th.kind === "FTR" || th.kind === "UAV") && r > 15) want = (want + 12 * Math.sin(this.tSim / 9 + th.weave) + 360) % 360; }
        th.trk = want; const d = th.gs / 3600 * dt;
        th.x += Math.sin(want * D2R) * d; th.y += Math.cos(want * D2R) * d; r = Math.hypot(th.x, th.y);
        if (th.release && r < 70 && !th.outbound) {
          for (let i = 0; i < th.release; i++) { const c = this.spawn("CM", 0, 0, this.tSim, 0, th.x + i * 0.3, th.y); c.start = this.tSim; }
          th.release = 0; th.outbound = true; this.L(`${th.cs} RELEASED STAND-OFF WEAPONS AND TURNED AWAY`, "#f2b632");
        }
        if (th.outbound && r > 130) { this.remove(th, "LEFT AREA"); continue; }
        const detR = Math.min(120 * THREATS[th.kind].sig, th.alt < 3000 ? horizon(th.alt) : 999);
        if (!th.detected && r <= detR) {
          th.detected = true; th.det = this.tSim; th.status = "TRACKED"; this.score.detected++;
          const msl = th.kind === "CM" || th.kind === "ASM";
          this.L(`NEW TRACK ${th.cs} RNG ${Math.round(r)} BRG ${String(Math.round(Math.atan2(th.x, th.y) * R2D + 360) % 360).padStart(3, "0")} ${THREATS[th.kind].name}`, msl ? "#ff4d4d" : "#f2b632");
          if (msl) { toast(`<b style="color:#ff4d4d">VAMPIRE</b> ${th.cs} ${THREATS[th.kind].name} at ${Math.round(r)} NM`, "#ff4d4d", 3500); buzz([80, 60, 80]); }
        }
        if (th.detected && th.ident === "UNK" && this.tSim - th.det >= ID_DELAY && !th.outbound) { th.ident = "HOS"; this.L(`${th.cs} CLASSIFIED HOSTILE`, "#ff4d4d"); }
        if (r < 0.5 && !th.outbound) {
          this.score.leakers++; this.leakFlash = performance.now();
          this.L(`LEAKER: ${th.cs} REACHED THE DEFENDED POINT`, "#ff4d4d");
          toast(`<b style="color:#ff4d4d">LEAKER</b> ${th.cs} reached the defended point`, "#ff4d4d"); buzz([300, 100, 300]); alarm("IMMEDIATE", "EXERCISE LEAKER", th.cs, th.cs + " " + THREATS[th.kind].name + " reached the defended point (synthetic)");
          this.remove(th, "LEAKER"); continue;
        }
        if (th.detected) this.sync(th);
      }
      this.moveMissiles(dt); this.pointDefence();
      if (this.wcs !== "HOLD") this.autoEngage();
      this.splashes = this.splashes.filter(s => performance.now() - s[2] < 12000);
      if (this.running && this.threats.size && ![...this.threats.values()].some(t => t.alive && !t.outbound) && !this.missiles.length) {
        this.L("ALL THREATS RESOLVED. " + this.scoreLine(), "#f2b632");
        toast(`<b>EXERCISE COMPLETE</b><br>${this.scoreLine()}`, "#3dff7a", 9000); buzz(120); alarm("ROUTINE", "EXERCISE", "", this.scen + " complete: " + this.scoreLine());
        this.ended = this.scoreLine(); this.running = false;
        for (const th of this.threats.values()) tracks.delete(th.hx);
        syncEX(); setFoot(); renderSide();
      }
    },
    sync(th) {
      let t = tracks.get(th.hx); const now = Date.now() / 1000;
      if (!t) { t = { hx: th.hx, ex: true, hist: [], lvl: 1, first: now, popup: performance.now() }; tracks.set(th.hx, t); }
      const ll = invfwd(th.x, th.y);
      Object.assign(t, { f: th.cs, r: "", ty: th.kind, al: Math.round(th.alt), gs: Math.round(th.gs), tr: Math.round(th.trk), vr: 0,
        x: th.x, y: th.y, dx: th.x, dy: th.y, la: ll[0], lo: ll[1], pt: now, gnd: false,
        rg: Math.hypot(th.x, th.y), brg: (Math.atan2(th.x, th.y) * R2D + 360) % 360,
        hostile: th.ident === "HOS", friend: false, pat: (th.ident === "HOS" ? "HOS " : "UNK ") + th.status });
      if (!t._h || now - t._h > 3) { t._h = now; t.hist.push([th.x, th.y]); if (t.hist.length > 60) t.hist.shift(); }
    },
    remove(th, why) {
      th.alive = false; th.status = why; tracks.delete(th.hx);
      this.missiles = this.missiles.filter(m => m.tgt !== th.hx);
      if (selected === th.hx) selected = null;
    },
    evaluate(th) {
      const r = Math.hypot(th.x, th.y), a = th.trk * D2R, vx = th.gs / 3600 * Math.sin(a), vy = th.gs / 3600 * Math.cos(a);
      const closing = -(th.x * vx + th.y * vy) / Math.max(r, 1e-6), ttg = closing > 1e-4 ? r / closing : Infinity;
      const vv = vx * vx + vy * vy, tc = vv > 0 ? -(th.x * vx + th.y * vy) / vv : 0;
      const cpa = tc > 0 ? Math.hypot(th.x + vx * tc, th.y + vy * tc) : r, w = THREATS[th.kind].w;
      const score = (cpa < 8 && ttg !== Infinity) ? 100 * w * Math.exp(-Math.min(ttg, 3600) / 400) : 25 * w * Math.exp(-r / 60);
      return { score, ttg, cpa };
    },
    ranked() { return [...this.threats.values()].filter(t => t.alive && t.detected).map(th => Object.assign({ th }, this.evaluate(th))).sort((a, b) => b.score - a.score); },
    solution(th, wk) {
      const w = WEAPONS[wk];
      if (this.stock[wk] <= 0) return { ok: false, why: "MAGAZINE EMPTY" };
      if (!(w.hmin <= th.alt && th.alt <= w.hmax)) return { ok: false, why: "OUTSIDE HEIGHT ENVELOPE" };
      if (wk === "PD") { const r = Math.hypot(th.x, th.y); return { ok: r <= w.rmax, why: r > w.rmax ? "OUTSIDE RANGE" : "" }; }
      const a = th.trk * D2R, sol = pip(th.x, th.y, th.gs / 3600 * Math.sin(a), th.gs / 3600 * Math.cos(a), w.speed / 3600);
      if (!sol) return { ok: false, why: "NO INTERCEPT" };
      const rp = Math.hypot(sol[1], sol[2]);
      if (rp > w.rmax) return { ok: false, why: `PIP OUTSIDE MAX RANGE (${Math.round(rp)} NM)`, sol };
      if (rp < w.rmin) return { ok: false, why: "PIP INSIDE MIN RANGE", sol };
      return { ok: true, why: "", sol };
    },
    ready(wk) { const w = WEAPONS[wk]; return this.missiles.filter(m => m.w === wk).length < w.chan && this.tSim - this.lastFire[wk] >= w.cycle; },
    launch(th, wk, note) {
      const w = WEAPONS[wk]; this.mseq++; this.stock[wk]--; this.lastFire[wk] = this.tSim; this.score.fired[wk]++;
      this.missiles.push({ id: this.mseq, w: wk, x: 0, y: 0, tgt: th.hx, t0: this.tSim, tmax: w.rmax / (w.speed / 3600) * 1.4, trail: [[0, 0]], pip: null });
      th.status = "ENGAGED " + w.short;
      this.L(`BIRDS AWAY: ${w.short} #${this.mseq} AT ${th.cs} RNG ${Math.round(Math.hypot(th.x, th.y))}${note || ""}`, "#6fd0ff"); buzz(40);
    },
    autoEngage() {
      for (const { th } of this.ranked()) {
        if (th.outbound) continue;
        if (this.wcs === "TIGHT" && th.ident !== "HOS") continue;
        const inflight = this.missiles.filter(m => m.tgt === th.hx).length;
        if (inflight >= (this.doctrine === "SLS" ? 1 : 2)) continue;
        for (const wk of ["LR", "MR"]) { const s = this.solution(th, wk); if (s.ok && this.ready(wk)) { this.launch(th, wk); break; } }
      }
    },
    engage(hx, wk) {
      if (!hx) { toast("Hook a track first", "#f2b632", 2500); return; }
      const th = this.threats.get(hx);
      if (!th) { const t = tracks.get(hx) || {}; const m = `${esc(t.f || t.r || hx.toUpperCase())} is a LIVE track - not engageable. Only exercise threats can be engaged.`;
        toast(m, "#f2b632"); this.L(m.replace(/<[^>]+>/g, ""), "#6f90a8"); return; }
      if (!th.alive) return;
      if (this.wcs === "HOLD") { this.L("WEAPONS HOLD - ENGAGEMENT REFUSED. SET WCS TIGHT OR FREE.", "#f2b632"); toast("WEAPONS HOLD - set WCS TIGHT or FREE", "#f2b632", 2500); return; }
      const reasons = [];
      for (const k of (wk ? [wk] : ["LR", "MR", "PD"])) {
        const s = this.solution(th, k);
        if (s.ok && k === "PD") { this.gun(th); return; }
        if (s.ok && this.ready(k)) { this.launch(th, k, " (MANUAL)"); return; }
        reasons.push(WEAPONS[k].short + ": " + (s.why || "LAUNCHER NOT READY"));
      }
      this.L(`NO FIRING SOLUTION ON ${th.cs} - ${reasons.join("; ")}`, "#f2b632"); toast(`No firing solution on ${th.cs}`, "#f2b632", 2500);
    },
    cease() {
      const n = this.missiles.length;
      for (const m of this.missiles) { const th = this.threats.get(m.tgt); if (th && th.alive) th.status = "TRACKED"; }
      this.missiles = []; this.L(`CEASE FIRE - ${n} MISSILE(S) DESTROYED IN FLIGHT`, "#f2b632");
    },
    gun(th) {
      const w = WEAPONS.PD; this.stock.PD--; this.lastFire.PD = this.tSim; this.score.fired.PD++;
      this.splashes.push([th.x, th.y, performance.now(), "GUN"]);
      if (Math.random() < w.pk * THREATS[th.kind].pkf) this.kill(th, "CIWS"); else this.L(`CIWS BURST ON ${th.cs} - NO KILL`, "#f2b632");
    },
    pointDefence() {
      if (this.wcs === "HOLD" || this.stock.PD <= 0 || this.tSim - this.lastFire.PD < WEAPONS.PD.cycle) return;
      for (const { th } of this.ranked()) { if (th.outbound) continue; if (this.solution(th, "PD").ok) { this.gun(th); return; } }
    },
    kill(th, by) {
      this.score.killed++; this.splashes.push([th.x, th.y, performance.now(), "SPLASH"]);
      this.L(`SPLASH ${th.cs} (${THREATS[th.kind].name}) BY ${by}`, "#6fd0ff"); buzz([30, 40, 30]);
      this.remove(th, "KILL - " + by);
    },
    moveMissiles(dt) {
      const keep = [];
      for (const m of this.missiles) {
        const th = this.threats.get(m.tgt), w = WEAPONS[m.w], vm = w.speed / 3600;
        if (!th || !th.alive) continue;
        const a = th.trk * D2R, sol = pip(th.x - m.x, th.y - m.y, th.gs / 3600 * Math.sin(a), th.gs / 3600 * Math.cos(a), vm);
        const gx = sol ? m.x + sol[1] : th.x, gy = sol ? m.y + sol[2] : th.y; m.pip = [gx, gy];
        const dx = gx - m.x, dy = gy - m.y, dist = Math.hypot(dx, dy), step = vm * dt, hr = Math.hypot(th.x - m.x, th.y - m.y);
        if (hr <= Math.max(0.2, step * 1.05) || dist <= step) {
          m.x = th.x; m.y = th.y; let pk = w.pk * THREATS[th.kind].pkf; if (m.w === "LR" && th.alt < 500) pk *= 0.9;
          if (Math.random() < Math.min(0.97, pk)) { this.score.hits++; this.kill(th, `${w.short} #${m.id}`); }
          else { this.score.misses++; th.status = "TRACKED (MISS)"; this.splashes.push([th.x, th.y, performance.now(), "MISS"]); this.L(`MISS: ${w.short} #${m.id} ON ${th.cs} - RE-ENGAGE`, "#f2b632"); }
          continue;
        }
        m.x += dx / dist * step; m.y += dy / dist * step; m.trail.push([m.x, m.y]); if (m.trail.length > 40) m.trail.shift();
        if (this.tSim - m.t0 > m.tmax) { this.score.misses++; th.status = "TRACKED"; this.L(`${w.short} #${m.id} SELF-DESTRUCT (FLIGHT TIME EXCEEDED)`, "#f2b632"); continue; }
        keep.push(m);
      }
      this.missiles = keep;
    },
    scoreLine() { const s = this.score; if (!s) return ""; const f = s.fired; return `DETECTED ${s.detected}  KILLED ${s.killed}  LEAKERS ${s.leakers}  ROUNDS ${f.LR + f.MR + f.PD} (LR ${f.LR} / MR ${f.MR} / CIWS ${f.PD})`; },
  };
  FC.resetScore(); FC.replenish();
  window.__fcEngine = FC;
  function syncEX() { EX.on = FC.running; EX.name = FC.running ? FC.scen : ""; EX.kills = FC.score ? FC.score.killed : 0; EX.score = EX.kills * 100; }

  // hook the console's exercise entry points onto the fire control engine
  window.exStart = name => FC.start(SCENARIOS[name] ? name : "FOUR-SHIP RAID");
  window.exStop = () => FC.end();
  window.exTick = dt => { if (FC.running) { const sub = dt * FC.rate; FC.step(sub); } };

  // overlays on the PPI (exercise tab): weapon envelopes, missiles, PIPs, splashes
  const _drawTracks = window.drawTracks;
  window.drawTracks = function (dt) {
    _drawTracks(dt);
    if (TAB !== "EXERCISE") return;
    const sc = scale();
    ctx.save(); ctx.setLineDash([6, 6]); ctx.lineWidth = 1;
    for (const k of ["LR", "MR"]) { const w = WEAPONS[k]; ctx.strokeStyle = w.col; ctx.globalAlpha = 0.45; ctx.beginPath(); ctx.arc(cx, cy, w.rmax * sc, 0, 7); ctx.stroke();
      ctx.globalAlpha = 0.8; ctx.fillStyle = w.col; ctx.font = "9px monospace"; ctx.fillText(w.short + " " + w.rmax + "NM", cx + 4, cy - w.rmax * sc - 3); }
    ctx.setLineDash([]); ctx.globalAlpha = 1;
    // defended point
    ctx.strokeStyle = "#ff6a00"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx, cy, 7, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - 11, cy); ctx.lineTo(cx + 11, cy); ctx.moveTo(cx, cy - 11); ctx.lineTo(cx, cy + 11); ctx.stroke();
    for (const m of FC.missiles) {
      const w = WEAPONS[m.w]; ctx.strokeStyle = w.col; ctx.lineWidth = 1.5; ctx.beginPath();
      m.trail.forEach((p, i) => { const X = sx(p[0]), Y = sy(p[1]); i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); }); ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(sx(m.x), sy(m.y), 2.6, 0, 7); ctx.fill();
      if (m.pip) { const X = sx(m.pip[0]), Y = sy(m.pip[1]); ctx.strokeStyle = w.col; ctx.lineWidth = 1; ctx.beginPath();
        ctx.moveTo(X - 4, Y - 4); ctx.lineTo(X + 4, Y + 4); ctx.moveTo(X + 4, Y - 4); ctx.lineTo(X - 4, Y + 4); ctx.stroke(); }
    }
    const th = selected && FC.threats.get(selected);
    if (th && th.alive) for (const k of ["LR", "MR"]) { const s = FC.solution(th, k); if (s.sol) { const X = sx(s.sol[1]), Y = sy(s.sol[2]);
      ctx.strokeStyle = s.ok ? WEAPONS[k].col : "#6f90a8"; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(X, Y); ctx.stroke(); ctx.setLineDash([]);
      ctx.beginPath(); ctx.arc(X, Y, 5, 0, 7); ctx.stroke(); ctx.fillStyle = ctx.strokeStyle; ctx.font = "9px monospace"; ctx.fillText("PIP " + WEAPONS[k].short + " T+" + Math.round(s.sol[0]) + "s", X + 7, Y + 3); } }
    const now = performance.now();
    for (const s of FC.splashes) { const age = (now - s[2]) / 1000; if (age > 4) continue; const X = sx(s[0]), Y = sy(s[1]);
      ctx.globalAlpha = 1 - age / 4; ctx.strokeStyle = s[3] === "MISS" ? "#f2b632" : s[3] === "GUN" ? "#ff7aa8" : "#ffffff"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(X, Y, 6 + age * 14, 0, 7); ctx.stroke(); ctx.font = "10px monospace"; ctx.fillStyle = ctx.strokeStyle; ctx.fillText(s[3], X + 10, Y - 10); }
    ctx.globalAlpha = 1;
    if (now - FC.leakFlash < 1500 && ((now / 150) | 0) % 2) { ctx.strokeStyle = "#ff4d4d"; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(cx, cy, R - 3, 0, 7); ctx.stroke(); }
    ctx.restore();
  };
  const _drawHUD = window.drawHUD;
  window.drawHUD = function () {
    if (TAB === "MIL") {
      ctx.fillStyle = "#9bbcd2"; ctx.font = "10px monospace"; ctx.textAlign = "left";
      ctx.fillText("MILITARY FILTER  RANGE " + range + " NM", 10, 16); ctx.fillText("SITE " + site.label, 10, 29);
      ctx.textAlign = "right"; ctx.fillText("MIL IN AREA " + (counts.mil || 0) + "   WORLDWIDE " + (MIL.list ? MIL.list.length : "…"), W - 10, 16); ctx.textAlign = "left"; return;
    }
    if (TAB !== "EXERCISE") { _drawHUD(); return; }
    ctx.fillStyle = "#ff6a00"; ctx.font = "bold 10px monospace"; ctx.textAlign = "left";
    ctx.fillText("*** EXERCISE *** SYNTHETIC THREATS ONLY", 10, 16);
    ctx.fillStyle = "#9bbcd2"; ctx.font = "10px monospace";
    ctx.fillText((FC.running ? FC.scen : "STANDBY") + "  T+" + Math.round(FC.tSim) + "s  x" + FC.rate, 10, 29);
    ctx.fillText("WCS " + FC.wcs + "  " + (FC.doctrine === "SLS" ? "SHOOT-LOOK-SHOOT" : "SALVO") + "  R " + range, 10, 42);
    ctx.textAlign = "right"; const s = FC.score;
    ctx.fillText("KILL " + s.killed + "  LEAK " + s.leakers + "  DET " + s.detected, W - 10, 16);
    ctx.fillText("LR " + FC.stock.LR + "  MR " + FC.stock.MR + "  CIWS " + FC.stock.PD, W - 10, 29);
    ctx.fillText("IN FLIGHT " + FC.missiles.length, W - 10, 42); ctx.textAlign = "left";
  };

  /* ================================================================ MIL tab */
  const MIL = { list: null, at: 0, err: "", busy: false };
  async function loadMil(force) {
    if (MIL.busy || (!force && Date.now() - MIL.at < 60000)) return;
    MIL.busy = true;
    try { MIL.list = await API.milGlobal(); MIL.at = Date.now(); MIL.err = ""; } catch (e) { MIL.err = String(e.message || e); }
    MIL.busy = false; if (TAB === "MIL") renderSide();
  }
  const _active = window.activeTracks;
  window.activeTracks = function () { if (TAB === "MIL") return [...tracks.values()].filter(t => !t.ex && t.ml); return _active(); };

  /* ================================================================ side panel renderers */
  let keepScroll = 0;
  const _renderSide = window.renderSide;
  window.renderSide = function () {
    const st = document.querySelector("#side .store"); if (st) keepScroll = st.scrollTop;
    if (TAB === "EXERCISE") { _renderSide(); renderFC($("#side")); }
    else if (TAB === "MIL") { _renderSide(); renderMil($("#side")); }
    else _renderSide();
    const st2 = document.querySelector("#side .store"); if (st2) st2.scrollTop = keepScroll;
    if (TAB === "PPI") addEngageHint();
  };
  function addEngageHint() {
    const ins = $("#inspector"); if (!ins || !selected) return;
    const t = tracks.get(selected); if (!t || t.ex) return;
    const d = document.createElement("div"); d.className = "ins-sub"; d.style.marginTop = "6px";
    d.innerHTML = `LIVE TRACK // <span style="color:var(--dim)">NOT ENGAGEABLE</span> &nbsp; <a href="#" id="globeLink" style="color:var(--cyan)">OPEN ON GLOBE ↗</a>`;
    ins.appendChild(d);
    $("#globeLink").onclick = e => { e.preventDefault(); location.href = "https://globe.adsb.lol/?icao=" + encodeURIComponent(t.hx.replace("~", "")); };
  }
  function seg(name, vals, cur) { return `<div class="fcbar seg" data-seg="${name}">${vals.map(v => `<button data-v="${v}" class="${v == cur ? "on" : ""}">${v === "SLS" ? "SHOOT-LOOK-SHOOT" : v === "SS" ? "SALVO (2)" : (typeof v === "number" ? "x" + v : v)}</button>`).join("")}</div>`; }
  function fmtT(s) { if (!isFinite(s)) return "OPENING"; s = Math.round(s); return s >= 60 ? Math.floor(s / 60) + "m" + String(s % 60).padStart(2, "0") : s + "s"; }
  function renderFC(side) {
    const logHtml = FC.log.slice(0, 40).map(l => `<div style="color:${l.col}">${l.t} ${esc(l.msg)}</div>`).join("") || `<div style="color:var(--dim)">No events.</div>`;
    const ctl = `${seg("wcs", ["HOLD", "TIGHT", "FREE"], FC.wcs)}${seg("doc", ["SLS", "SS"], FC.doctrine)}${seg("rate", [1, 2, 4], FC.rate)}`;
    if (!FC.running) {
      side.innerHTML = `<div class="inspector" style="overflow:auto"><div class="ins-cs" style="color:#ff6a00">FIRE CONTROL</div>
        <div class="exnote">EXERCISE ONLY - SYNTHETIC THREATS. LIVE TRACKS ARE NEVER ENGAGEABLE.</div>
        ${FC.ended ? `<h4>LAST RESULT</h4><div class="ins-sub" style="color:#fff">${esc(FC.ended)}</div>` : ""}
        <h4>SCENARIO</h4>
        ${Object.keys(SCENARIOS).map(n => `<div class="item" style="padding:8px;border:1px solid var(--line);margin:4px 0;background:var(--panel2)" data-scen="${n}">
          <b style="color:#fff">${n}</b><div class="ins-sub" style="margin:2px 0 0">${SCENARIOS[n]}</div></div>`).join("")}
        <h4>WEAPON CONTROL / DOCTRINE / SIM RATE</h4>${ctl}
        <h4>HOW IT WORKS</h4><div class="ins-sub" style="color:var(--txt2)">Threats appear when inside radar cover (low-flyers only inside the radar horizon) and are classified HOSTILE after ${ID_DELAY}s.
        WCS FREE engages anything not friendly, TIGHT only hostiles, HOLD nothing. Hook a threat and press ENGAGE for a manual shot. LRSAM ${WEAPONS.LR.rmax} NM, MRSAM ${WEAPONS.MR.rmax} NM, CIWS ${WEAPONS.PD.rmax} NM. Weapon data is notional.</div>
        <h4>LOG</h4><div class="fclog">${logHtml}</div></div>`;
      side.querySelectorAll("[data-scen]").forEach(el => el.onclick = () => FC.start(el.dataset.scen));
    } else {
      const th = selected && FC.threats.get(selected);
      let insp = `<div class="ins-cs" style="color:var(--dim)">NO THREAT HOOKED</div><div class="ins-sub">TAP A THREAT ON THE SCOPE OR IN THE TABLE</div>`;
      if (th) {
        const ev = FC.evaluate(th), sols = ["LR", "MR", "PD"].map(k => { const s = FC.solution(th, k); return `<div class="k" style="color:${WEAPONS[k].col}">${WEAPONS[k].short}</div><div class="val" style="color:${s.ok ? "#3dff7a" : "var(--dim)"}">${s.ok ? "SOLUTION" + (s.sol ? " T+" + Math.round(s.sol[0]) + "s" : "") : esc(s.why)}</div>`; }).join("");
        insp = `<div class="ins-cs" style="color:${th.ident === "HOS" ? "var(--red)" : "#ff6a00"}">${th.cs} <small style="font-size:11px">EXER ${th.ident}</small></div>
          <div class="ins-sub">${THREATS[th.kind].name} // ${esc(th.status)}</div>
          <div class="grid2"><div class="k">RNG/BRG</div><div class="val">${Math.round(Math.hypot(th.x, th.y))} NM / ${String(Math.round(Math.atan2(th.x, th.y) * R2D + 360) % 360).padStart(3, "0")}</div>
          <div class="k">ALT / GS</div><div class="val">${Math.round(th.alt)} ft / ${Math.round(th.gs)} kt</div>
          <div class="k">TIME TO GO</div><div class="val">${fmtT(ev.ttg)}</div><div class="k">CPA</div><div class="val">${ev.cpa.toFixed(1)} NM</div>${sols}</div>`;
      }
      const rows = FC.ranked().map(({ th: t, ttg, score }) => `<tr data-hx="${t.hx}" class="${t.hx === selected ? "sel" : ""}"><td style="color:${t.ident === "HOS" ? "var(--red)" : "#ff6a00"}">${t.cs}</td><td>${t.kind}</td><td>${Math.round(Math.hypot(t.x, t.y))}</td><td>${fmtT(ttg)}</td><td>${Math.round(score)}</td><td>${esc(t.status)}</td></tr>`).join("");
      const mag = ["LR", "MR", "PD"].map(k => { const w = WEAPONS[k], pct = 100 * FC.stock[k] / w.stock;
        return `<div style="color:${w.col}">${w.short}</div><div class="bar"><i style="width:${pct}%;background:${w.col}"></i></div><div>${FC.stock[k]}/${w.stock}</div>`; }).join("");
      side.innerHTML = `<div class="inspector" id="inspector">${insp}
          <div class="fcbar"><button id="fcEng" style="background:#4a1010;border-color:var(--red);color:#fff">ENGAGE</button><button id="fcLR">LR</button><button id="fcMR">MR</button><button id="fcCease">CEASE FIRE</button></div>
          ${ctl}<div class="mag">${mag}</div>
          <div class="exnote">EXERCISE ${esc(FC.scen)} // KILLED ${FC.score.killed} LEAKERS ${FC.score.leakers}</div></div>
        <div class="store"><table><thead><tr><th>THREAT</th><th>TYPE</th><th>RNG</th><th>TTG</th><th>TEWA</th><th>STATUS</th></tr></thead><tbody id="storeBody">${rows || `<tr><td colspan=6 style="color:var(--dim)">No threats held yet - watch the scope edge.</td></tr>`}</tbody></table>
          <div class="fclog" style="margin:6px">${logHtml}</div></div>`;
      $("#fcEng").onclick = () => { FC.engage(selected); renderSide(); };
      $("#fcLR").onclick = () => { FC.engage(selected, "LR"); renderSide(); };
      $("#fcMR").onclick = () => { FC.engage(selected, "MR"); renderSide(); };
      $("#fcCease").onclick = () => { FC.cease(); renderSide(); };
      const sb = $("#storeBody"); if (sb) sb.onclick = e => { const tr = e.target.closest("tr"); if (tr && tr.dataset.hx) { selected = tr.dataset.hx; renderSide(); } };
    }
    side.querySelectorAll("[data-seg]").forEach(g => g.onclick = e => { const b = e.target.closest("button"); if (!b) return; const v = b.dataset.v;
      if (g.dataset.seg === "wcs") { FC.wcs = v; FC.L("WEAPON CONTROL STATUS " + v, "#f2b632"); }
      if (g.dataset.seg === "doc") FC.doctrine = v;
      if (g.dataset.seg === "rate") FC.rate = +v;
      renderSide(); });
  }
  function renderMil(side) {
    const L = MIL.list || [];
    const rows = L.slice(0, 250).map(m => `<tr data-hx="${m.hx}" class="${m.hx === selected ? "sel" : ""}"><td style="color:var(--amber)">${esc(m.f || m.r || m.hx.toUpperCase())}</td><td>${esc(m.ty)}</td><td>${m.gnd ? "GND" : m.al == null ? "---" : "F" + String(Math.round(m.al / 100)).padStart(3, "0")}</td><td>${m.d == null ? "" : m.d + "/" + String(m.b).padStart(3, "0")}</td><td>${esc(m.sq)}</td></tr>`).join("");
    const near = L.filter(m => m.d != null && m.d <= range).length;
    side.innerHTML = `<div class="inspector"><div class="ins-cs" style="color:var(--amber)">MILITARY</div>
      <div class="ins-sub">${L.length} aircraft flagged military worldwide (public ADS-B, adsb.lol) // ${near} inside ${range} NM. ${MIL.busy ? "UPDATING…" : MIL.err ? "<span style='color:var(--red)'>" + esc(MIL.err) + "</span>" : "Updated " + (MIL.at ? Math.round((Date.now() - MIL.at) / 1000) + "s ago" : "-")}</div>
      <div class="fcbar"><button id="milRefresh">REFRESH</button></div></div>
      <div class="store"><table><thead><tr><th>C/S</th><th>TYPE</th><th>HGT</th><th>NM/BRG</th><th>SQK</th></tr></thead><tbody id="milBody">${rows || `<tr><td colspan=5 style="color:var(--dim)">${MIL.busy ? "Loading…" : "No data."}</td></tr>`}</tbody></table></div>`;
    $("#milRefresh").onclick = () => loadMil(true);
    $("#milBody").onclick = e => { const tr = e.target.closest("tr"); if (!tr || !tr.dataset.hx) return; const m = L.find(x => x.hx === tr.dataset.hx); if (!m) return;
      if (tracks.has(m.hx)) { selected = m.hx; setSheet("peek"); renderSide(); return; }
      toast(`<b style="color:var(--amber)">${esc(m.f || m.r || m.hx.toUpperCase())}</b> ${esc(m.ty)} ${m.d != null ? m.d + " NM from site" : "no position"} - outside the scope. <a href="#" style="color:var(--cyan)" onclick="location.href='https://globe.adsb.lol/?icao=${m.hx}';return false">GLOBE ↗</a>`, "var(--amber)", 7000); };
  }

  /* ================================================================ footer per tab */
  const _setFoot = window.setFoot;
  window.setFoot = function () {
    if (TAB === "MIL") { const t = TAB; TAB = "PPI"; _setFoot(); TAB = t; return; }
    if (TAB !== "EXERCISE") { _setFoot(); return; }
    const fc = $("#footControls"), fl = $("#footLeft");
    fl.innerHTML = `<span class="exnote">EXER</span> <b style="color:#ff6a00">${FC.running ? esc(FC.scen) : "STANDBY"}</b>`;
    fc.innerHTML = FC.running ? `<button id="bEng" style="background:#4a1010;border-color:var(--red)">ENGAGE</button><button id="bCease">CEASE</button><button id="bWcs">WCS ${FC.wcs}</button><button id="bRngOut">− RNG</button><button id="bRngIn">+ RNG</button><button id="bEnd">END</button>`
      : `<button id="bStart">START ${esc(FC.scen)}</button><button id="bPick">SCENARIOS</button>`;
    const on = (id, f) => { const b = document.getElementById(id); if (b) b.onclick = f; };
    on("bEng", () => { FC.engage(selected); renderSide(); }); on("bCease", () => FC.cease());
    on("bWcs", () => { FC.wcs = { HOLD: "TIGHT", TIGHT: "FREE", FREE: "HOLD" }[FC.wcs]; FC.L("WEAPON CONTROL STATUS " + FC.wcs, "#f2b632"); setFoot(); renderSide(); });
    on("bRngIn", () => { stepRange(-1); setFoot(); }); on("bRngOut", () => { stepRange(1); setFoot(); });
    on("bEnd", () => FC.end()); on("bStart", () => FC.start(FC.scen)); on("bPick", () => setSheet("open"));
  };

  /* ================================================================ tabs */
  tabbar.addEventListener("click", e => {
    const tb = e.target.closest(".tab"); if (!tb) return;
    if (tb.dataset.tab === "MILAIR") loadMil();
    if (tb.dataset.tab === "EXERCISE" && !FC.running && PHONE()) setSheet("open");
    else if (PHONE()) setSheet("closed");
    setTimeout(() => { setFoot(); renderSide(); }, 0);
  });
  setInterval(() => { if (TAB === "MIL") loadMil(); }, 15000);
  setInterval(() => { if (TAB === "EXERCISE" && FC.running && (!PHONE() || sheet !== "closed")) renderSide(); }, 1000);

  /* ================================================================ touch: bigger hook radius, pinch range */
  cv.addEventListener("click", e => {
    if (!PHONE() || TAB === "SPACE") return;
    const r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
    let best = null, bd = 30 * 30;
    for (const t of activeTracks()) { if (t.x == null) continue; const d = (sx(t.dx) - mx) ** 2 + (sy(t.dy) - my) ** 2; if (d < bd) { bd = d; best = t.hx; } }
    e.stopImmediatePropagation();
    selected = best; renderSide();
    if (best) setSheet(sheet === "open" ? "open" : "peek"); else if (sheet === "peek") setSheet("closed");
  }, true);
  const pts = new Map(); let pinch0 = null;
  cv.addEventListener("pointerdown", e => { pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
  cv.addEventListener("pointermove", e => {
    if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2 && pinch0 && TAB !== "SPACE") { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (d / pinch0 > 1.3) { stepRange(-1); pinch0 = d; setFoot(); } else if (d / pinch0 < 0.77) { stepRange(1); pinch0 = d; setFoot(); } }
  });
  const up = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch0 = null; };
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);

  /* ================================================================ alerts */
  const seenMil = new Set(), seenEmg = new Set(); let primed = false;
  setInterval(() => {
    const live = [...tracks.values()].filter(t => !t.ex && t.x != null);
    if (!live.length) return;
    if (splash.parentNode) { splash.style.opacity = 0; setTimeout(() => splash.remove(), 450); }
    for (const t of live) {
      const cs = esc(t.f || t.r || t.hx.toUpperCase());
      if (t.em && !seenEmg.has(t.hx)) { seenEmg.add(t.hx); alarm("FLASH", "EMERGENCY " + (t.sq || ""), t.f || t.r || t.hx.toUpperCase(), (t.ty || "") + " " + (t.rg != null ? Math.round(t.rg) + " NM" : ""));
        if (prefs.alertEmg) { toast(`<b style="color:var(--red)">EMERGENCY ${esc(t.sq)}</b> ${cs} ${esc(t.ty)} ${t.rg != null ? Math.round(t.rg) + " NM" : ""}`, "var(--red)", 9000); buzz([250, 120, 250, 120, 250]); } }
      if (t.ml && !seenMil.has(t.hx)) { seenMil.add(t.hx); if (primed) alarm("PRIORITY", "MILITARY", t.f || t.r || t.hx.toUpperCase(), (t.ty || "") + " entered " + range + " NM picture");
        if (primed && prefs.alertMil) { toast(`<b style="color:var(--amber)">MILITARY</b> ${cs} ${esc(t.ty)} ${t.rg != null ? Math.round(t.rg) + " NM / " + String(t.br ?? Math.round(t.brg || 0)).padStart(3, "0") : ""}`, "var(--amber)", 5000); buzz(60); } }
    }
    primed = true;
  }, 2000);
  setTimeout(() => { if (splash.parentNode) { splash.style.opacity = 0; setTimeout(() => splash.remove(), 450); } }, 9000);

  /* ================================================================ site changes */
  API.onSite(s => {
    site = s;
    if (FC.running) { FC.L("SITE MOVED - EXERCISE ENDED.", "#f2b632"); FC.end(); }
    for (const hx of [...tracks.keys()]) if (!tracks.get(hx).ex) tracks.delete(hx);
    selected = null; seenMil.clear(); primed = false; mapData = null; loadMap(); MIL.at = 0;
    toast(`Site set to <b>${esc(s.label)}</b> ${s.lat.toFixed(3)} ${s.lon.toFixed(3)}`, "var(--cyan)", 3000);
    renderSide();
  });

  /* ================================================================ menu button -> SOP / CONFIG tab */
  mb.onclick = () => window.__gotoTab && window.__gotoTab("CONFIG");

  /* ================================================================ Android back button */
  window.__back = function () {
    if (sheet !== "closed") { setSheet("closed"); return true; }
    if (selected) { selected = null; renderSide(); return true; }
    if (TAB !== "PPI") { tabbar.querySelector('[data-tab="PPI"]').click(); return true; }
    return false;
  };

  window.__m = { setSheet, toast, buzz, beep, prefs, savePrefs, FC, MIL, loadMil, alarm, alarms, WEAPONS, THREATS, esc, seenMil };
  syncEX(); setFoot(); renderSide(); fab.textContent = fabText();
  addEventListener("resize", () => { if (!PHONE()) setSheet("closed"); });
})();
