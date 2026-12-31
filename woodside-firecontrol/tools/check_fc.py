import importlib.machinery, importlib.util, math, os, sys, tempfile, time, json, urllib.request
os.environ['APPDATA'] = tempfile.mkdtemp()
ld = importlib.machinery.SourceFileLoader('fc', str(__import__('pathlib').Path(__file__).resolve().parent.parent / 'FireControl.pyw'))
spec = importlib.util.spec_from_loader('fc', ld); fc = importlib.util.module_from_spec(spec); ld.exec_module(fc)
ok = bad = 0
def check(name, cond, info=''):
    global ok, bad
    if cond: ok += 1
    else: bad += 1; print('FAIL', name, info)
# SGP4 vs ISS mean altitude from its mean motion
raw = fc.http_get('https://celestrak.org/NORAD/elements/gp.php?GROUP=stations&FORMAT=tle', timeout=25).decode()
L = [x.rstrip() for x in raw.splitlines() if x.strip()]
i = [k for k, x in enumerate(L) if x.startswith('ISS (ZARYA)')][0]
s = fc.parse_tle_sat(L[i], L[i+1], L[i+2])
mu = 398600.4418; ns = s['rev']*2*math.pi/86400; amean = (mu/ns**2)**(1/3) - 6378.137
g = fc.sat_geo(s, time.time())
print('ISS SGP4 alt %.0f km (mean %.0f), period %.1f min, sub %.1f %.1f' % (g[2], amean, s['period'], g[0], g[1]))
check('iss alt', abs(g[2] - amean) < 25, g)
check('iss lat within incl', abs(g[0]) <= 52.0, g)
# position continuity: 60 s step moves ~7.6 km/s * 60 = ~460 km
g2 = fc.sat_geo(s, time.time() + 60)
d = fc.geo(g[0], g[1], g2[0], g2[1])[0] * 1.852
check('iss ground speed', 380 < d < 520, d)
el, az = fc.look_angles({'lat': g[0], 'lon': g[1]}, g)
check('zenith el', el > 85, el)
# PIP: head-on target at 60 NM north, inbound 600 kt; missile 2400 kt -> meet at 48 NM after 72 s
p = fc.fc_pip(0, 60, 0, -600/3600, 2400/3600)
check('pip time', abs(p[0] - 72) < 0.5, p); check('pip range', abs(p[2] - 48) < 0.1, p)
check('pip none for faster target opening', fc.fc_pip(0, 10, 0, 3000/3600, 2400/3600) is None)
check('horizon CM', 20 < fc.fc_horizon_nm(150) < 26, fc.fc_horizon_nm(150))
print('PASSED %d FAILED %d' % (ok, bad)); sys.exit(1 if bad else 0)
