# Imported source set — Woodside Technology Fire Control 1.0

This directory holds the Fire Control 1.0 source files (air surveillance, space picture and
weapons direction exercise console, built on Sky Control 1.13) imported into this repository
for reference alongside the React submarine station.

## Layout

The upload arrived as a flat set of files; the directory structure below was reconstructed from
the paths assumed by the build scripts themselves:

- `README.txt`, `changelog.md`, `version-info.txt` — project readme, Mayday work changelog, Windows version resource
- `setup_firecontrol.py` — per-user Windows installer (built into `FireControl-1.0-Setup.exe`)
- `livetest.py` — isolated live test / screenshot harness
- `tools/` — desktop patch set: `make_firecontrol.py` + `fc_module.py` build `FireControl.pyw` from
  `base/SkyControl-1.13.pyw`; `check_fc.py` runs the SGP4/PIP self-checks against that generated file
- `android/` — Android edition: `MainActivity.java`, `AndroidManifest.xml`, `build_apk.py`,
  `build_web.py`, `web_bundle.py`, `web/` (console HTML + JS layers), `assets/geo.json` (map/airspace data)
- `hub/` — Mayday hub backend: `hub_api.py` (allowlisted feed proxy), `patch_sky.py`

## Not included

- `base/SkyControl-1.13.pyw` and the generated `FireControl.pyw` (desktop main source)
- `android/signing/` (APK signing key — must stay private; updates are signed with the same key)
- Hub service unit, Caddy config and deploy scripts

All exercise threats in this software are synthetic and weapon figures are notional.
