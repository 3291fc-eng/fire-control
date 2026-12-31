# Fire Control V10.2 Windows installer

This folder builds a Windows setup executable for Fire Control. The installer
places the station on disk, creates Start Menu and desktop shortcuts, and
registers an uninstaller.

The product is Fire Control. The station itself is the Vite production build
in `dist/`. Development still uses `npm run dev` on port **1212**.

## What the installer does

- Installs to `%ProgramFiles%\Fire Control` by default
- Copies the Vite production build into `web\`
- Installs `FireControl.exe` as the Start Menu and desktop shortcut target
- Uses `public/firecontrol.ico` for the setup file, shortcuts, and Add or Remove Programs
- Writes an uninstaller (`Uninstall.exe`) and an Add or Remove Programs entry
- Serves the installed station on [http://127.0.0.1:1212/](http://127.0.0.1:1212/) when the launcher stub is used

## Desktop shell

A packaged desktop `.exe` was not on the V10.2 branch when this installer was
prepared. Until that shell lands, the installer ships a launcher stub:

- `installer/launcher/firecontrol.c`

The stub starts a desktop shell if one is already beside it:

- `FireControl-Desktop.exe`
- `desktop\FireControl.exe`

When the desktop worker produces a Windows build, point the installer at it
and rebuild:

```bash
# Unpacked Electron / desktop folder that contains FireControl.exe
export FIRECONTROL_DESKTOP_DIR=/path/to/win-unpacked

# Or a single desktop executable
export FIRECONTROL_DESKTOP_EXE=/path/to/FireControl.exe

./installer/build-windows.sh
```

The build script also looks automatically for:

- `desktop/FireControl.exe`
- `release/win-unpacked/FireControl.exe`
- `dist-electron/win-unpacked/FireControl.exe`
- `out/FireControl-win32-x64/FireControl.exe`

If a desktop shell is packaged, it becomes `FireControl.exe` in the install
folder. The Vite `web\` payload is still installed so the station files remain
available.

## Build on Linux (cross-compile)

NSIS `makensis` produces a real Windows setup `.exe` from Linux. MinGW-w64
builds the launcher stub.

```bash
sudo apt-get install nsis gcc-mingw-w64-x86-64
npm install
chmod +x installer/build-windows.sh
./installer/build-windows.sh
```

Output:

```
installer/out/FireControl-10.2.0-Setup.exe
```

Confirm it is a Windows PE executable:

```bash
file installer/out/FireControl-10.2.0-Setup.exe
```

Expected: `PE32 executable (GUI) Intel 80386, for MS Windows, Nullsoft Installer self-extracting archive`

## Build on Windows

1. Install Node.js 20+, NSIS 3, and MinGW-w64 (unless a desktop shell is already built).
2. From the repository root:

```bat
installer\build-windows.cmd
```

## Install and remove

1. Run `FireControl-10.2.0-Setup.exe`.
2. Choose the install folder and finish setup.
3. Open **Fire Control** from the desktop or Start Menu.
4. To remove it, use **Uninstall Fire Control** on the Start Menu, or Windows
   Settings → Apps → Fire Control.

The launcher stub keeps a local station process on port 1212. Uninstall stops
`FireControl.exe` before removing files.

## Limitations

- The current payload uses the launcher stub, not the desktop shell, until that
  executable is supplied at build time.
- The stub needs Microsoft Edge, Google Chrome, or another default browser.
- Port 1212 must be free. `npm run dev` uses the same port.
- The setup executable is unsigned.
- This Linux VM cannot run the Windows installer GUI; the artefact is still a
  genuine NSIS Windows setup `.exe`.
