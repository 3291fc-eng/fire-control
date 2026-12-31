"""Fire Control 1.0 - per-user Windows installer (no admin rights needed).

Built into FireControl-1.0-Setup.exe by Build-Installer.bat, with FireControl.exe and README.txt bundled as payload.
  - installs to %LOCALAPPDATA%\\Programs\\FireControl (changeable)
  - Desktop and Start Menu shortcuts
  - entry in Settings > Apps (Add/Remove Programs) with an uninstaller
  - settings in %APPDATA%\\FireControl are never touched
Command line:  /S  silent install with defaults     /D=<folder>  install folder
"""
import ctypes, os, pathlib, shutil, subprocess, sys, threading, winreg

APP = 'Fire Control'
VERSION = '1.0'
PUBLISHER = 'Woodside Technology Limited t/a MaydayUK'
EXE = 'FireControl.exe'
REG_KEY = r'Software\Microsoft\Windows\CurrentVersion\Uninstall\FireControl'
NO_WINDOW = 0x08000000
PAYLOAD = pathlib.Path(getattr(sys, '_MEIPASS', pathlib.Path(__file__).resolve().parent.parent / 'dist')) / 'payload'


def shell_folder(csidl):
    buf = ctypes.create_unicode_buffer(260)
    ctypes.windll.shell32.SHGetFolderPathW(None, csidl, None, 0, buf)
    return pathlib.Path(buf.value)


DESKTOP = shell_folder(0x10)          # CSIDL_DESKTOPDIRECTORY (follows OneDrive redirection)
START_MENU = shell_folder(0x02)       # CSIDL_PROGRAMS
DEFAULT_DIR = pathlib.Path(os.environ['LOCALAPPDATA']) / 'Programs' / 'FireControl'


def running():
    out = subprocess.run(['tasklist', '/fi', 'imagename eq ' + EXE, '/fo', 'csv', '/nh'],
                         capture_output=True, text=True, creationflags=NO_WINDOW).stdout
    return EXE.lower() in out.lower()


def powershell(script, **env):
    r = subprocess.run(['powershell', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script],
                       capture_output=True, text=True, creationflags=NO_WINDOW, env=dict(os.environ, **env))
    if r.returncode:
        raise RuntimeError(r.stderr.strip() or 'PowerShell failed')


def make_shortcut(lnk, target, workdir):
    powershell("$s=(New-Object -ComObject WScript.Shell).CreateShortcut($env:FC_LNK);"
               "$s.TargetPath=$env:FC_TGT;$s.WorkingDirectory=$env:FC_DIR;$s.IconLocation=$env:FC_TGT+',0';"
               "$s.Description='Fire Control 1.0';$s.Save()",
               FC_LNK=str(lnk), FC_TGT=str(target), FC_DIR=str(workdir))


UNINSTALL_PS1 = r'''# Fire Control uninstaller (written by setup). Settings in %APPDATA%\FireControl are kept.
param([switch]$Silent)
$ErrorActionPreference = 'SilentlyContinue'
$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
if (-not $Silent) {
    Add-Type -AssemblyName System.Windows.Forms
    $a = [System.Windows.Forms.MessageBox]::Show("Remove Fire Control 1.0 from this PC?`n`nYour settings in %APPDATA%\FireControl are kept.", 'Uninstall Fire Control', 'YesNo', 'Question')
    if ($a -ne 'Yes') { exit 1 }
}
Get-Process FireControl | Where-Object { $_.Path -like "$dir\*" } | Stop-Process -Force
Start-Sleep -Milliseconds 800
@(%SHORTCUTS%) | ForEach-Object { Remove-Item -LiteralPath $_ -Force }
Remove-Item -LiteralPath 'HKCU:\%REGKEY%' -Recurse -Force
Set-Location $env:TEMP
Remove-Item -LiteralPath $dir -Recurse -Force
if (-not $Silent) { [System.Windows.Forms.MessageBox]::Show('Fire Control has been removed.', 'Uninstall Fire Control') | Out-Null }
'''


def install(target, desktop=True, startmenu=True, log=print):
    target = pathlib.Path(target)
    src = PAYLOAD / EXE
    if not src.exists():
        raise RuntimeError('installer payload missing: ' + str(src))
    if running():
        raise RuntimeError('Fire Control is running. Close it and try again.')
    log('Copying files to %s' % target)
    target.mkdir(parents=True, exist_ok=True)
    tmp = target / (EXE + '.new')
    shutil.copy2(src, tmp)
    os.replace(tmp, target / EXE)
    if (PAYLOAD / 'README.txt').exists():
        shutil.copy2(PAYLOAD / 'README.txt', target / 'README.txt')
    shortcuts = []
    if desktop:
        log('Creating Desktop shortcut')
        shortcuts.append(DESKTOP / (APP + '.lnk'))
        make_shortcut(shortcuts[-1], target / EXE, target)
    if startmenu:
        log('Creating Start Menu shortcut')
        shortcuts.append(START_MENU / (APP + '.lnk'))
        make_shortcut(shortcuts[-1], target / EXE, target)
    # older installs may have left shortcuts the new uninstaller should also remove
    for old in (DESKTOP / (APP + '.lnk'), START_MENU / (APP + '.lnk')):
        if old not in shortcuts and old.exists():
            shortcuts.append(old)
    log('Writing uninstaller')
    ps_list = ','.join("'" + str(s).replace("'", "''") + "'" for s in shortcuts)
    (target / 'Uninstall.ps1').write_text(UNINSTALL_PS1.replace('%SHORTCUTS%', ps_list).replace('%REGKEY%', REG_KEY),
                                          encoding='utf-8-sig')
    uninstall = 'powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "%s"' % (target / 'Uninstall.ps1')
    size_kb = sum(f.stat().st_size for f in target.iterdir() if f.is_file()) // 1024
    log('Registering in Settings > Apps')
    with winreg.CreateKey(winreg.HKEY_CURRENT_USER, REG_KEY) as k:
        for name, kind, val in (('DisplayName', winreg.REG_SZ, APP), ('DisplayVersion', winreg.REG_SZ, VERSION),
                                ('Publisher', winreg.REG_SZ, PUBLISHER), ('DisplayIcon', winreg.REG_SZ, str(target / EXE) + ',0'),
                                ('InstallLocation', winreg.REG_SZ, str(target)), ('UninstallString', winreg.REG_SZ, uninstall),
                                ('QuietUninstallString', winreg.REG_SZ, uninstall + ' -Silent'),
                                ('EstimatedSize', winreg.REG_DWORD, size_kb), ('NoModify', winreg.REG_DWORD, 1),
                                ('NoRepair', winreg.REG_DWORD, 1)):
            winreg.SetValueEx(k, name, 0, kind, val)
    log('Done.')
    return target / EXE


def gui():
    import tkinter as tk
    from tkinter import filedialog, messagebox
    BG, FG, ACC, DIM = '#0b1410', '#b9f5c8', '#3ddc84', '#5f8f6c'
    root = tk.Tk()
    root.title('Fire Control %s Setup' % VERSION)
    root.configure(bg=BG)
    root.resizable(False, False)
    try:
        root.iconbitmap(str(PAYLOAD / 'firecontrol.ico'))
    except Exception:
        pass
    font = ('Consolas', 10)
    tk.Label(root, text='FIRE CONTROL %s' % VERSION, bg=BG, fg=ACC, font=('Consolas', 18, 'bold')).pack(anchor='w', padx=18, pady=(16, 0))
    tk.Label(root, text='Sky Control 1.13 base  -  per-user install, no admin rights needed', bg=BG, fg=DIM, font=font).pack(anchor='w', padx=18)
    frm = tk.Frame(root, bg=BG)
    frm.pack(fill='x', padx=18, pady=(14, 4))
    tk.Label(frm, text='Install folder', bg=BG, fg=FG, font=font).grid(row=0, column=0, sticky='w')
    path = tk.StringVar(value=str(DEFAULT_DIR))
    tk.Entry(frm, textvariable=path, width=58, bg='#10201a', fg=FG, insertbackground=FG, relief='flat', font=font).grid(row=1, column=0, sticky='we', ipady=3)

    def browse():
        d = filedialog.askdirectory(initialdir=path.get())
        if d:
            path.set(str(pathlib.Path(d) / 'FireControl') if pathlib.Path(d).name.lower() != 'firecontrol' else d)
    tk.Button(frm, text='Browse...', command=browse, bg='#173226', fg=FG, relief='flat', font=font).grid(row=1, column=1, padx=(6, 0))
    opts = {}
    for key, label in (('desktop', 'Desktop shortcut'), ('startmenu', 'Start Menu shortcut'), ('launch', 'Launch Fire Control when finished')):
        opts[key] = tk.BooleanVar(value=True)
        tk.Checkbutton(root, text=label, variable=opts[key], bg=BG, fg=FG, selectcolor=BG, activebackground=BG,
                       activeforeground=ACC, font=font).pack(anchor='w', padx=14)
    status = tk.StringVar(value='Ready to install.')
    tk.Label(root, textvariable=status, bg=BG, fg=DIM, font=font, anchor='w', width=70).pack(fill='x', padx=18, pady=(10, 0))
    bar = tk.Frame(root, bg=BG)
    bar.pack(fill='x', padx=18, pady=14)
    btn = tk.Button(bar, text='INSTALL', bg=ACC, fg=BG, relief='flat', font=('Consolas', 11, 'bold'), width=12)
    btn.pack(side='right')
    tk.Button(bar, text='Cancel', command=root.destroy, bg='#173226', fg=FG, relief='flat', font=font, width=10).pack(side='right', padx=8)

    def run():
        btn.config(state='disabled')

        def work():
            try:
                exe = install(path.get(), opts['desktop'].get(), opts['startmenu'].get(),
                              log=lambda m: root.after(0, status.set, m))
            except Exception as e:
                root.after(0, lambda: (messagebox.showerror('Fire Control Setup', str(e)), btn.config(state='normal'),
                                       status.set('Install failed.')))
                return

            def finish():
                status.set('Installed to %s' % exe.parent)
                if opts['launch'].get():
                    subprocess.Popen([str(exe)], cwd=str(exe.parent))
                messagebox.showinfo('Fire Control Setup', 'Fire Control %s is installed.\n\nUninstall it from Settings > Apps.' % VERSION)
                root.destroy()
            root.after(0, finish)
        threading.Thread(target=work, daemon=True).start()
    btn.config(command=run)
    root.mainloop()


if __name__ == '__main__':
    args = sys.argv[1:]
    folder = next((a[3:] for a in args if a.upper().startswith('/D=')), str(DEFAULT_DIR))
    if any(a.upper() in ('/S', '/SILENT') for a in args):
        try:
            install(folder, log=lambda m: None)
        except Exception as e:
            sys.exit(str(e))
    else:
        gui()
