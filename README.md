# Fire Control V10.2

A browser-based fire-control station for submarine operations. The console covers passive sonar, contact tracking, target motion analysis, weapon employment, ship control, communications and damage.

Builder documentation, source map, and extension notes are in [BUILD.md](BUILD.md).

## Running the station

```bash
npm install
npm run dev
```

The station is served on [http://127.0.0.1:1212/](http://127.0.0.1:1212/). A production build is available with `npm run build`, and `npm run preview` serves that build on the same port.

## Console layout

The main station uses a four-part combat layout on desktop:

- Top: identity bar, status tiles, Zulu clock, sensor-chain LEDs, time controls
- Left: track store
- Centre: numbered displays 01–09, including the PPI-style tactical plot
- Right: ship, weapon, communications and damage panels
- Bottom: the operations log and status bar

On screens narrower than 980 pixels the panels stack so the same station remains usable on a tablet.

Four display themes are available by applying a class to `body` or `#root`:

- `theme-raf` — navy ops-room chrome with green phosphor scopes (default)
- `theme-green` — classic P1 green phosphor console
- `theme-amber` — P3 amber CRT
- `theme-ice` — cold blue sector-ops console

## Features

- Passive sonar with broadband waterfall, LOFAR tonals and bearing-time traces
- Contact list with Sierra tracks and promotion to fire-control master tracks
- Bearings-only tracking and target motion analysis, including two-leg manoeuvres and Ekelund ranging
- Residual dot stack for judging solution quality
- Geographic plot, bathymetry and periscope / ESM views
- Weapon presets, tube state, wire guidance, run-to-enable and snapshot fire
- Own-ship course, speed, depth, quiet running, cavitation, masts and emergency blow
- Layer depth, convergence zones, shadow zones, self-noise and simplified sound propagation
- Surface groups, helicopters, sonobuoys, mines and under-ice operations
- Rules of engagement: weapons hold, tight or free
- Communications, including Emergency Action Messages (EAMs) and launch drills
- Strategic launch display (09) with SLBM aim and warhead configs, launch presets and two-officer release checks — notional game figures only
- Damage control for fire, flooding, hot-run and reactor casualties
- Preset drills across the GIUK Gap, Barents Sea, North Atlantic, South China Sea, Mediterranean and Arctic
- Custom drill editor, glossary, platform database and scored debrief

## Platforms and weapons

Own-ship and contact data cover a wide set of submarines, escorts, merchants and weapons. Speeds, depths, tube counts and sensor figures are drawn from public navy fact files, encyclopaedias and defence reporting, and are rounded for use on the station.

## Emergency Action Messages

EAMs on the communications station are message traffic used for authentication and launch-drill procedure. Authenticators, two-person checks and launch sequences exist only inside this application.

## Archived source

`woodside-firecontrol/` holds the imported Woodside Technology Fire Control 1.0 source set (desktop patch tools, Android and hub web editions). See `woodside-firecontrol/IMPORTED.md` for layout and contents. A GitHub Actions workflow builds `FireControl.exe` on Windows from the generated source.
