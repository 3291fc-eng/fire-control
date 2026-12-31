# Fire Control V10.2 — packaging and run guide

This note covers how Fire Control is built, how to run the browser station, and how the Windows installer and desktop executable are produced. Builder notes for the station itself are in [BUILD.md](BUILD.md).

Repository: [https://github.com/3291fc-eng/fire-control](https://github.com/3291fc-eng/fire-control)

Release name: **FireControl - V10.2**

V10.2 is on the default branch `cursor/submarine-fire-control-sim-7805`.

## Language and toolchain

Fire Control is a single-page station written in:

- **TypeScript** for application and station logic
- **React** for the interface
- **HTML and CSS** for the shell, themes, and layout
- **Vite** for the development server and the production build

There is no backend. Drill state, settings, and custom drills stay in the browser.

## Requirements

- Node.js 20 or newer
- npm 10 or newer
- A current desktop browser (Chrome, Edge, Firefox)

The published Windows installer does not need Node.js or npm. A native Windows toolchain is required only when rebuilding the installer or the desktop executable from source.

## Run the browser station

```bash
git clone https://github.com/3291fc-eng/fire-control.git
cd fire-control
npm install
npm run dev
```

Vite serves the station on **port 1212** and stops if that port is taken (`vite.config.ts`: `host: 127.0.0.1`, `port: 1212`, `strictPort: true`).

Open [http://127.0.0.1:1212/](http://127.0.0.1:1212/).

On first load the menu must paint: radar mark, **FIRE CONTROL V10.2**, Zulu clock, and the drill list. If the page stays blank, confirm the server is on 1212 and that `index.html` still contains the “Fire Control loading…” fallback inside `#root`.

Other scripts:

```bash
npm run build     # tsc -b && vite build  → dist/
npm run preview   # serve the production build on port 1212
npm run lint      # oxlint
```

`npm run preview` uses the same port as the development server. Stop one before starting the other.

## Production web build

```bash
npm install
npm run build
```

Static files land in `dist/`, including `index.html`, the hashed JavaScript and CSS bundles, and the radar icons from `public/`. Any static host can serve that folder. If the host is not Vite preview, configure it to serve `index.html` for `/`.

Published V10.2 archives and the Windows installer (these names exist on the GitHub release):

| Artefact | Status | Filename |
| --- | --- | --- |
| Source archive | Published | `FireControl-V10.2-source.zip` |
| Production web archive | Published | `FireControl-V10.2-web.zip` |
| Windows installer | Published | `FireControl-10.2.0-Setup.exe` |

Release: [https://github.com/3291fc-eng/fire-control/releases/tag/v10.2](https://github.com/3291fc-eng/fire-control/releases/tag/v10.2)

Installer download: [https://github.com/3291fc-eng/fire-control/releases/download/v10.2/FireControl-10.2.0-Setup.exe](https://github.com/3291fc-eng/fire-control/releases/download/v10.2/FireControl-10.2.0-Setup.exe)

Installer source: [PR #3](https://github.com/3291fc-eng/fire-control/pull/3)

## Windows installer

The Windows installer exists. Download `FireControl-10.2.0-Setup.exe` from the link above. The installer project is in [PR #3](https://github.com/3291fc-eng/fire-control/pull/3).

The current installer:

- Does not need npm
- Starts the station on port 1212
- Opens the default browser

Port 1212 must be free. `npm run dev` uses the same port.

### Install and run

1. Run `FireControl-10.2.0-Setup.exe` on Windows.
2. Accept the install location offered by the installer, or choose another folder.
3. Launch Fire Control from the Start menu or desktop shortcut created by the installer.
4. Confirm the station starts on port 1212 and the default browser opens the painted Fire Control menu, not a blank page.
5. Uninstall from Windows Settings → Apps, or from the uninstall entry created by the installer.

## Desktop executable

A separate desktop-window executable is still pending. Do not treat any desktop `.exe` filename as final until that artefact exists.

| Artefact | Status | Filename |
| --- | --- | --- |
| Desktop-window executable | **Pending** | *(not built yet)* |
| Windows installer | Published | `FireControl-10.2.0-Setup.exe` |

### Layout

| Path | Role | Status |
| --- | --- | --- |
| `dist/` | Vite production build of the station | Produced by `npm run build` |
| `installer/` | Windows installer project | In [PR #3](https://github.com/3291fc-eng/fire-control/pull/3); not on the default branch yet |
| `electron/` or `src-tauri/` | Desktop shell that loads the production station in its own window | **Pending** — neither directory is present |

When the desktop-window executable lands, record its real filename in the table above.

## Checks after a packaging change

1. `npm run build` succeeds and `dist/` contains `index.html`.
2. The station serves on port 1212 (`npm run dev` or `npm run preview`).
3. First load shows the Fire Control menu, radar mark, and Zulu clock.
4. The published installer starts the station on port 1212 and opens the default browser, without npm.
5. If a desktop-window executable has been added, record its real filename and confirm it opens on the same menu.
