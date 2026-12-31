# Fire Control V10.2 — builder’s guide

This document is for people who will run, change, or extend Fire Control. The product is a browser station for submarine fire control: passive sonar, contact tracking, target motion analysis, ship control, and weapon employment.

Repository: [https://github.com/3291fc-eng/fire-control](https://github.com/3291fc-eng/fire-control)

Release name: **FireControl - V10.2**

## What this product is

Fire Control is a single-page React application. It runs entirely in the browser. There is no backend, no live sensor feed, and no external track source. Drill state, settings, and custom drills are stored in `localStorage`.

The operator console uses a navy ops-room chrome with green phosphor scopes by default (RAF theme). Other themes are Green phosphor, Amber phosphor, and Ice sector-ops.

Keep the product presented as Fire Control. Use British English in the interface. Model behaviour from public principles only: bearings-only tracking, two-leg manoeuvre, Ekelund ranging, lead angle, run time, and simplified sound layers. Do not add live ADS-B, satellite tracks, or air-surveillance feeds.

## Requirements

- Node.js 20 or newer (this tree was built with Node 24)
- npm 10 or newer
- A current desktop browser (Chrome, Edge, Firefox)

No database, API keys, or native toolchain is required.

## Run locally

```bash
git clone https://github.com/3291fc-eng/fire-control.git
cd fire-control
git checkout cursor/console-theme-merge-0b38   # until this work is merged
npm install
npm run dev
```

Vite is configured to serve on **port 1212** and to fail if that port is taken:

- Dev: [http://127.0.0.1:1212/](http://127.0.0.1:1212/)
- Config: `vite.config.ts` (`host: 127.0.0.1`, `port: 1212`, `strictPort: true`)

Other scripts:

```bash
npm run build     # tsc -b && vite build  → dist/
npm run preview   # serve the production build on port 1212
npm run lint      # oxlint
```

If the first paint is blank, confirm the dev server is on 1212 and that `index.html` still contains the “Fire Control loading…” fallback inside `#root`.

## How an operator uses the station

1. Open the menu. It must show Fire Control, the radar mark, Zulu clock, and drill list — not a black page.
2. Optional: **Fit and display** to choose boat, theme, realism, difficulty, layout, sound, and loadout.
3. Start **LIVE**, a preset drill, or a custom drill. Read the briefing, then **Proceed**.
4. On the console:
   - Left: track store (Sierra tracks; promote to Master).
   - Centre: numbered displays `01`–`09`.
   - Right: ship control, weapon control, communications, damage control.
   - Bottom: operations log and own-ship status.
5. Time: `1`–`6` select compression, `Space` holds, `Tab` cycles displays.
6. Build a picture on broadband BTR, LOFAR, and bearing-time. Enter a solution on **05 Fire control**. Use **07 Torpedo** / **08 Missile** for presets, then the weapon panel to flood, equalise, open the door, and fire. Use **09 Strategic** for SLBM aim, notional warhead configs and authenticated launch.
7. **Save** writes the current drill. **Secure** ends the serial and opens the debrief. **Continue** on the menu restores a save.

## Source map

| Path | Role |
| --- | --- |
| `index.html` | Shell, favicon, loading text, default `theme-raf` |
| `vite.config.ts` | React plugin and port 1212 |
| `src/main.tsx` | React root and station error boundary |
| `src/app.tsx` → `src/App.tsx` | Screen state machine, animation loop, save/load |
| `src/index.css` | Theme variables and console chrome |
| `src/App.css` | Layout helpers for menus, weapons, sonar focus |
| `src/ui/Chrome.tsx` | Identity bar, Zulu clock, radar mark, menu frame |
| `src/ui/Menus.tsx` | Menu, briefing, fit and display, database, glossary |
| `src/ui/Console.tsx` | Combat console: tiles, sensor chain, tabs, track store |
| `src/ui/Displays.tsx` | Canvas displays: plot, BTR, LOFAR, bearing-time, TMA, periscope |
| `src/ui/Panels.tsx` | Ship, weapons, comms, damage, log, `applyTheme` |
| `src/ui/WeaponScreens.tsx` | Torpedo and missile preset screens |
| `src/ui/StrategicScreen.tsx` | Strategic (SLBM) launch config and release screen |
| `src/ui/Editor.tsx` | Custom drill editor, JSON import/export |
| `src/ui/Tutorial.tsx` | Instruction steps |
| `src/ui/Debrief.tsx` | Score, replay, timeline |
| `src/sim/types.ts` | All shared types, including `ThemeId` and `SimSnapshot` |
| `src/sim/engine.ts` | `FireControlSim` — the authoritative world |
| `src/sim/sonar.ts` | Source level, self noise, transmission loss, SNR, detection |
| `src/sim/tma.ts` | Residuals, Ekelund range, auto solution, quality |
| `src/sim/bathy.ts` | Bathymetry grid and depth sampling |
| `src/sim/math.ts` | Bearings, wrap, destination point, formatting |
| `src/sim/live.ts` | LIVE drill generator |
| `src/sim/scoring.ts` | Debrief score |
| `src/data/*.ts` | Platforms, surface ships, weapons, strategic configs, regions, drills, glossary |
| `src/storage.ts` | Settings, save game, custom drills |
| `src/audio/sound.ts` | Click, ping, flood, launch, ambient |
| `public/firecontrol.ico`, `public/firecontrol.png` | Radar PPI mark |

## Runtime architecture

`App.tsx` owns the current `GameScreen`:

`menu` → `briefing` / `live-brief` → `console` → `debrief`

plus `editor`, `tutorial`, `glossary`, `custom`, `database`.

While the screen is `console`, a `requestAnimationFrame` loop calls `sim.tick(dt)` and replaces the React snapshot from `sim.snapshot()`. Displays are presentational: they read `SimSnapshot` and draw. UI actions call methods on `FireControlSim`.

`FireControlSim` holds own ship, entities, tracks, solutions, tubes, preset, environment, logs, EAMs, casualties, waterfall/LOFAR matrices, bathymetry, and objectives. Serialisation is JSON via `serialize()`. Continue restores a drill definition and starts a fresh sim from that drill (the save payload currently keys off `drill`).

Coordinates are nautical miles on a local tangent plane: `+x` east, `+y` north. Bearings are degrees true, 0 at north, clockwise. Depth is metres, positive down.

## Simulation loop (`FireControlSim.tick`)

Each tick, scaled by compression unless paused:

1. Move own ship toward ordered course, speed, and depth.
2. Move contacts and weapons; resolve seekers, hits, and counter-detection.
3. Update sonar: broadband bins, LOFAR rows, track birth/update/loss.
4. Age solutions and residuals.
5. Fire scripted drill events, casualties, and EAM traffic.
6. Evaluate objectives, grounding, and end conditions.

Useful public methods include `orderCourse`, `orderSpeed`, `orderDepth`, `setQuiet`, `raiseMast`, `selectTrack`, `promoteMaster`, `classifyTrack`, `setSolution`, `autoTma`, `loadTube`, `floodTube`, `equaliseTube`, `openDoor`, `fireTube`, `setCompression`, `setPaused`, `serialize`.

When adding behaviour, change the engine first, then expose it on `SimSnapshot` if the UI must show it, then add the control.

## Displays

`src/ui/Displays.tsx` draws every canvas.

- Palette comes from CSS variables (`--console-bg`, `--ring`, `--sweep`, `--hud`, `--phosphor`, and the rest). Theme changes therefore recolour scopes without a second palette table, except `sonarColour()`, which switches green / amber / ice scales from `document.body`.
- **01 Tactical plot** (`GeoDisplay`): pan with drag, zoom with wheel. Draws bathymetry contours, region box, own-ship track, bearing lines, solutions, own weapons, detected mines, range rings, bearing ticks every 5° with labels every 30°, a slow sweep, and HUD text. Keep pan/zoom and bathymetry if you restyle it.
- **02 Broadband BTR**, **03 LOFAR**, **04 Bearing-time**: these must stay readable. Gram painting is peak-normalised in `paintGram`. Do not cover tonals or the bearing trace with opaque overlays.
- **05 Fire control**: manual range/course/speed, optional Auto TMA, residual dot stack, Ekelund helper text.
- **06 Periscope / ESM**: visual look only with the mast raised; ESM strobes from held tracks.

`useCanvasDraw` sizes the canvas to its parent and redraws when the revision key changes. Plot sweep uses `performance.now()` inside the draw so it keeps moving while the snapshot clock updates.

## Themes

`ThemeId` is `'raf' | 'green' | 'amber' | 'ice'`.

| Id | Look |
| --- | --- |
| `raf` | Default. Navy/slate chrome (`#070c13` / `#0d1622`), pale labels, amber headings, cyan active tabs, green phosphor on scopes only |
| `green` | P1 green phosphor console |
| `amber` | P3 amber CRT |
| `ice` | Cold blue sector-ops |

Implementation points:

- CSS: `src/index.css` (`body.theme-*`)
- Apply: `applyTheme` in `src/ui/Panels.tsx` sets the class on `body`, `html`, and `#root`
- Persist: `src/storage.ts` key `fc.settings`
- Stored `glass` is migrated to `ice`
- Settings UI: Fit and display in `src/ui/Menus.tsx`

To add a theme: extend `ThemeId`, add a CSS block, add the id to `THEMES` in storage, add a `<option>` in Fit and display, and extend `applyTheme`’s class list.

RAF tokens to keep if you restyle chrome:

```
bg #070c13, panel #0d1622, panel2 #121e2d, panel3 #1a2b40
line #31536f, text #cfe2ef, amber #f2b632, cyan #6fd0ff
scope #010705, ring #1f7a50, sweep #7dffb2, phosphor #3dff7a
```

## Console chrome

`Console.tsx` structure, top to bottom:

1. Identity bar: radar mark, FIRE CONTROL V10.2, boat and region, status tiles (tracks, masters, tubes ready, hull, picture), Zulu clock and sim time
2. Sensor chain LEDs driven by station state (sonar, quiet/cavitation, masts, wire, tubes, reactor, propulsion, hull, damage control, ROE)
3. Optional LIVE banner, then the alert strip
4. Ops bar: drill name, compression, pause, save, secure
5. Track store, numbered displays, right-hand panels, log
6. Footer: course, speed, depth, seabed, layer, sea state, hull

`.console` is a flex column so optional LIVE banners cannot collapse the ops bar. Keep time compression and Secure reachable.

Menus, briefing, editor, glossary, database, instruction, and debrief use `MenuFrame` so they share the same identity bar.

## Data you can extend

**Platforms** — `src/data/platforms.ts`. Each boat needs id, navy, hull type, speeds, depths, tube count, noise figures, default loadout.

**Surface contacts** — `src/data/surface.ts`.

**Weapons** — `src/data/weapons.ts`. `kind` is `torpedo`, `asw-torpedo`, `cruise`, `asuw`, `slbm`, or `decoy`. Tube load filters SLBM out of the ordinary tube list.

**Strategic launch** — `src/data/strategic.ts` holds notional warhead/yield options and launch presets; `src/ui/StrategicScreen.tsx` is display 09; `FireControlSim.setStrategicConfig()` / `launchStrategic()` apply the config and run the release checks (strategic missiles embarked, two-officer EAM authentication, 30–60 m launch depth). All warhead figures are game figures only.

**Regions** — `src/data/regions.ts`. Width/height in nautical miles, origin lat/lon, shelf/ice flags, typical layer.

**Drills** — `src/data/drills.ts`. A `DrillDef` needs id, name, briefing, region, own boat, environment, ROE, contacts, optional mines, objectives, optional scripted events, time limit.

**Glossary** — `src/data/glossary.ts`.

After adding a preset drill, it appears on the menu automatically through `PRESET_DRILLS`. Custom drills live under `fc.custom-drills`.

## Storage keys

| Key | Contents |
| --- | --- |
| `fc.settings` | Theme, realism, sound, own boat, loadout, layout, difficulty |
| `fc.save` | Serialised sim / drill for Continue |
| `fc.custom-drills` | Operator-built drills |

`sanitiseSettings` drops unknown themes and fills defaults. Keep that function in step with any new setting.

## Audio

`src/audio/sound.ts` uses the Web Audio API. The station calls `sfx.click`, `sfx.ping`, `sfx.flood`, `sfx.launch`, `sfx.alert`, plus ambient level from own speed. Sound can be turned off in Fit and display; `App.tsx` then stops ambient.

## Product rules for further work

- British English in the interface (`equalise`, `manoeuvre`).
- Present the product as Fire Control.
- Royal Navy practice in styling; public principles only.
- Do not add classification banners or meta labels that describe the product as a simulator, game, or approximation.
- Do not turn this repository into an air-surveillance or ADS-B console.
- Keep LOFAR and bearing-time readable.
- Keep a visible menu on first load.
- Serve on port 1212.

## Suggested verification after a change

1. `npm run build` and `npm run lint`
2. `npm run dev` and open port 1212
3. Confirm the menu is painted, with radar mark and Zulu clock
4. Start Single-merchant TMA, Proceed
5. Confirm ops-bar compression, Pause, Save, and Secure are visible and clickable
6. Check 01 plot (rings, ticks, sweep, own ship), 02 BTR after a short run, 03 LOFAR, 04 bearing-time, 05 fire control
7. Fit and display: switch RAF / Green / Amber / Ice
8. Save, Secure, debrief, Continue

## Production build

```bash
npm run build
npm run preview
```

Static files land in `dist/`. Any static host can serve that folder. If the host is not Vite preview, configure the host to serve `index.html` for `/`. The radar icons in `public/` are copied into the build.

## Version

This tree is **Fire Control V10.2**. The previous desktop program’s RAF console look was merged into the submarine station: navy chrome, phosphor scopes, numbered tabs, status tiles, Zulu clock, sensor-chain LEDs, PPI-style tactical plot, and the radar mark. Submarine features, drills, TMA, weapons, sound, and save/load remain.
