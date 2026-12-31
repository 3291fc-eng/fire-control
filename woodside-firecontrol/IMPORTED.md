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
- `base/SkyControl-1.13.pyw` — Sky Control 1.13 base source (supplied separately)
- `tools/` — desktop patch set: `make_firecontrol.py` + `fc_module.py` build `FireControl.pyw` from
  `base/SkyControl-1.13.pyw` (31 patches); `check_fc.py` runs the SGP4/PIP self-checks against the
  generated file; `check113.py` runs the 1.13 regression checks (original hardcoded Windows paths)
- `android/` — Android edition: `MainActivity.java`, `AndroidManifest.xml`, `build_apk.py`,
  `build_web.py`, `web_bundle.py`, `web/` (console HTML + JS layers), `assets/geo.json` (map/airspace data)
- `hub/` — Mayday hub backend: `hub_api.py` (allowlisted feed proxy), `patch_sky.py`

## Building the EXE

`FireControl.pyw` is generated, not committed. Run `python tools/make_firecontrol.py` from this
directory (works on any OS) to produce it, then package on Windows with PyInstaller.

The GitHub Actions workflow `.github/workflows/build-firecontrol-exe.yml` does this end to end on
`windows-latest`: generates `FireControl.pyw`, runs `check_fc.py`, builds `FireControl.exe` with
PyInstaller and uploads it as a workflow artifact. Trigger it by pushing changes under
`woodside-firecontrol/` to a `vibe/` branch, or manually via workflow dispatch.

## Not included

- The generated `FireControl.pyw` (rebuilt by the steps above)
- `android/signing/` (APK signing key — must stay private; updates are signed with the same key)
- `Build-Installer.bat` and the Inno Setup script, so the `FireControl-1.0-Setup.exe` installer is
  not built by CI — only the plain `FireControl.exe`
- Hub service unit, Caddy config and deploy scripts

All exercise threats in this software are synthetic and weapon figures are notional.
