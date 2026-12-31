"""Run Fire Control against an isolated data folder, screenshot the window at given times, let --selftest close it.
usage: livetest.py TARGET OUTDIR shot1_s[,shot2_s...] [extra args...]   (env FC_TAB, FC_DEMO, FC_RATE pass through)"""
import ctypes, os, pathlib, shutil, site, subprocess, sys, time
from PIL import ImageGrab

target, out_dir, times = sys.argv[1], pathlib.Path(sys.argv[2]), [float(x) for x in sys.argv[3].split(',')]
extra = sys.argv[4:]
data = out_dir / 'appdata'
(data / 'FireControl').mkdir(parents=True, exist_ok=True)
real = pathlib.Path(os.environ['APPDATA']) / 'SkyControl' / 'settings.json'
dst = data / 'FireControl' / 'settings.json'
if not dst.exists() and real.exists():
    shutil.copy(real, dst)
env = dict(os.environ, PYTHONPATH=site.getusersitepackages(), APPDATA=str(data), SC_SELFTEST_MS=str(int((max(times) + 20) * 1000)))
cmd = [target] if target.lower().endswith('.exe') else [os.path.join(os.path.dirname(sys.executable), 'pythonw.exe'), target]
proc = subprocess.Popen(cmd + ['--allow-multiple', '--selftest'] + extra, env=env)
u = ctypes.windll.user32
ctypes.windll.shcore.SetProcessDpiAwareness(1)
PROC = ctypes.WINFUNCTYPE(ctypes.c_bool, ctypes.c_void_p, ctypes.c_void_p)

def capture(hwnd):
    """Render the window itself (works when it is behind other windows)."""
    from PIL import Image
    g = ctypes.windll.gdi32
    r = (ctypes.c_long * 4)()
    ctypes.windll.user32.GetWindowRect(hwnd, r)
    w, h = r[2] - r[0], r[3] - r[1]
    hdc = ctypes.windll.user32.GetWindowDC(hwnd)
    mdc = g.CreateCompatibleDC(hdc)
    bmp = g.CreateCompatibleBitmap(hdc, w, h)
    g.SelectObject(mdc, bmp)
    ctypes.windll.user32.PrintWindow(hwnd, mdc, 2)
    class BIH(ctypes.Structure):
        _fields_ = [('biSize', ctypes.c_uint32), ('biWidth', ctypes.c_int32), ('biHeight', ctypes.c_int32), ('biPlanes', ctypes.c_uint16),
                    ('biBitCount', ctypes.c_uint16), ('biCompression', ctypes.c_uint32), ('biSizeImage', ctypes.c_uint32),
                    ('biXPelsPerMeter', ctypes.c_int32), ('biYPelsPerMeter', ctypes.c_int32), ('biClrUsed', ctypes.c_uint32), ('biClrImportant', ctypes.c_uint32)]
    bi = BIH(ctypes.sizeof(BIH), w, -h, 1, 32, 0, 0, 0, 0, 0, 0)
    buf = ctypes.create_string_buffer(w * h * 4)
    g.GetDIBits(mdc, bmp, 0, h, buf, ctypes.byref(bi), 0)
    img = Image.frombuffer('RGBA', (w, h), buf, 'raw', 'BGRA', 0, 1).convert('RGB')
    g.DeleteObject(bmp); g.DeleteDC(mdc); ctypes.windll.user32.ReleaseDC(hwnd, hdc)
    return img

t0 = time.time()
for n, at in enumerate(times):
    time.sleep(max(0, at - (time.time() - t0)))
    found = []

    def cb(h, _):
        b = ctypes.create_unicode_buffer(200)
        u.GetWindowTextW(h, b, 200)
        if b.value.startswith('FIRE CONTROL') and u.IsWindowVisible(h):
            found.append(h)
        return True
    u.EnumWindows(PROC(cb), None)
    if not found:
        print('no window at', at, 'exit', proc.poll())
        continue
    p = out_dir / ('shot%d.png' % n)
    u.ShowWindow(found[0], 9)
    u.SetWindowPos(found[0], -1, 0, 0, 0, 0, 0x0001 | 0x0002)   # topmost so the window really repaints
    time.sleep(1.5)
    capture(found[0]).save(p)
    u.SetWindowPos(found[0], -2, 0, 0, 0, 0, 0x0001 | 0x0002)
    print('shot', n, at, p)
print('exit', proc.wait(timeout=120))
log = data / 'FireControl' / 'logs' / 'firecontrol.log'
text = log.read_text(encoding='utf-8', errors='replace') if log.exists() else ''
print(text[-2500:])
print('TRACEBACKS', text.count('Traceback'))
