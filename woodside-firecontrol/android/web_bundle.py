"""Shared builder for the Fire Control web bundle: used by build_apk.py (Android app) and build_web.py (Mayday hub).

Both editions run the same console (web/fsc-console.html) wired to the in-app data layer (api.js), the phone
layer (mobile.js) and the full desktop tab set (tabs.js). Feeds are fetched through /proxy?u=..., which the
Android app implements natively and the Mayday hub implements in hub_api.py."""
import pathlib
import shutil

HERE = pathlib.Path(__file__).resolve().parent
ASSETS = ('api.js', 'mobile.js', 'tabs.js')

PHONE_CSS = '''  @media (max-width:600px){
    header{flex-wrap:wrap;gap:6px;padding:6px 8px}
    .brand{font-size:17px} .sub{display:none}
    .tiles{gap:4px;margin-left:0;order:3;width:100%}
    .tiles .tile{flex:1;min-width:0;padding:2px 4px} .tiles .tile:nth-child(n+5){display:none}
    .tile .v{font-size:14px} .clock{min-width:0;margin-left:auto} .clock .z{font-size:14px} .clock .l{display:none}
    .tabs{padding:4px 6px} .tab{flex:1;padding:7px 4px;text-align:center}
    .sensorbar{overflow-x:auto;white-space:nowrap;padding:3px 6px}
    footer{padding:4px 6px;gap:6px} footer .controls{overflow-x:auto;flex-wrap:nowrap}
    footer button{padding:6px 8px;white-space:nowrap}
    .classbar{font-size:9px}
  }
</style>'''

# link back to the hub home page (web edition only)
HUB_LINK = ('<a href="/" style="position:fixed;left:6px;top:2px;z-index:99999;color:#3dff7a;'
            'font:700 11px monospace;text-decoration:none">&#9664; HUB</a>')


def make_index(edition):
    """edition: 'MOBILE' (Android app) or 'WEB' (Mayday hub)."""
    html = (HERE / 'web' / 'fsc-console.html').read_text(encoding='utf-8')
    title = 'FIRE CONTROL' if edition == 'MOBILE' else 'FIRE CONTROL // WEB'
    tail = '<script src="mobile.js"></script><script src="tabs.js"></script>' + (HUB_LINK if edition == 'WEB' else '')
    patches = [
        ('<script>\n', '<script src="api.js"></script>\n<script>\n'),
        ('async function getJSON(p){ const r=await fetch(p,{cache:"no-store"}); return r.json(); }',
         'async function getJSON(p){ return window.__api(p); }'),
        ('fetch("/api/config?range="+range,{cache:"no-store"})', 'window.__api("/api/config?range="+range)'),
        ('<div class="brand">FSC <small>CONSOLE</small></div>',
         '<div class="brand">FIRE CONTROL <small>%s</small></div>' % edition),
        ('<title>FSC CONSOLE // AIR &amp; SPACE SURVEILLANCE</title>', '<title>%s</title>' % title),
        ('</body>', tail + '</body>'),
        ('</style>', PHONE_CSS),
    ]
    for old, new in patches:
        assert html.count(old) >= 1, 'patch anchor missing: ' + old[:50]
        html = html.replace(old, new, 1)
    return html


def write_bundle(dst, edition):
    """Write index.html, the JS layers and geo.json into dst."""
    dst = pathlib.Path(dst)
    dst.mkdir(parents=True, exist_ok=True)
    (dst / 'index.html').write_text(make_index(edition), encoding='utf-8', newline='\n')
    for name in ASSETS:
        shutil.copy(HERE / 'web' / name, dst / name)
    shutil.copy(HERE / 'assets' / 'geo.json', dst / 'geo.json')
