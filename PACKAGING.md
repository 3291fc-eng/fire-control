# Fire Control V10.2 — packaging and run guide

This note covers how Fire Control is built, how to run the browser station, and how a Windows desktop executable and installer are meant to be produced. Builder notes for the station itself are in [BUILD.md](BUILD.md).

Repository: [https://github.com/3291fc-eng/fire-control](https://github.com/3291fc-eng/fire-control)

Release name: **FireControl - V10.2**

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

A native Windows toolchain is required only when building the desktop executable and installer, once those projects are in the tree.

## Run the browser station

```bash
git clone https://github.com/3291fc-eng/fire-control.git
cd fire-control
git checkout cursor/console-theme-merge-0b38   # until this work is merged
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

Published V10.2 web and source archives (these names exist on the GitHub release):

| Artefact | Status | Filename |
| --- | --- | --- |
| Source archive | Published | `FireControl-V10.2-source.zip` |
| Production web archive | Published | `FireControl-V10.2-web.zip` |

Release: [https://github.com/3291fc-eng/fire-control/releases/tag/v10.2](https://github.com/3291fc-eng/fire-control/releases/tag/v10.2)

## Desktop executable and installer

A Windows desktop executable and a Windows installer are planned so the station can be installed and opened without a separate browser session. Those projects are **not in this tree yet**. Do not treat any executable or setup filename as final until the files exist.

### Intended layout

Until the packaging work lands, the expected layout is:

| Path | Role | Status |
| --- | --- | --- |
| `dist/` | Vite production build of the station | Produced by `npm run build` |
| `electron/` or `src-tauri/` | Desktop shell that loads the production station | **Pending** — neither directory is present |
| `installer/` | Windows installer project | **Pending** — directory is not present |

If a later commit adds `electron/`, `src-tauri/`, `installer/`, or equivalent packaging files, follow the scripts and output names in those directories and replace the pending rows below with the real artefact names.

### Intended build order

1. Build the station: `npm install` then `npm run build`, producing `dist/`.
2. Build the desktop shell against that `dist/` output. The shell should open Fire Control as a local window, using the same station files as the browser build.
3. Build the installer from the desktop output so a Windows machine can install, launch, and uninstall Fire Control.

Exact commands belong with the desktop and installer projects. They are not listed here while those projects are absent.

### Pending Windows artefacts

Fill the filename column only after the files exist. Do not invent names.

| Artefact | Status | Filename |
| --- | --- | --- |
| Desktop executable | **Pending** | *(not built yet)* |
| Windows installer | **Pending** | *(not built yet)* |

### Intended install and run

Once the installer exists:

1. Run the installer on Windows.
2. Accept the install location offered by the installer, or choose another folder.
3. Launch Fire Control from the Start menu or desktop shortcut created by the installer.
4. Confirm the first screen is the painted Fire Control menu, not a blank window.
5. Uninstall from Windows Settings → Apps, or from the uninstall entry created by the installer.

Until the installer is published, run the station in the browser as described above.

## Checks after a packaging change

1. `npm run build` succeeds and `dist/` contains `index.html`.
2. The station serves on port 1212 (`npm run dev` or `npm run preview`).
3. First load shows the Fire Control menu, radar mark, and Zulu clock.
4. If a desktop executable or installer has been added, record its real filename in the table above and confirm the installed station opens on the same menu.
