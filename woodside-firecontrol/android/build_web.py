"""Build the Fire Control web edition for the Mayday hub tile (/fire/).

Output: <repo>/dist/web-fire/ (index.html, api.js, mobile.js, tabs.js, geo.json). Deploy with deploy_hub.ps1.
The hub's /proxy (hub_api.py) must allow the same feed hosts as MainActivity.ALLOWED."""
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import web_bundle  # noqa: E402

out = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else HERE.parent / 'dist' / 'web-fire'
web_bundle.write_bundle(out, 'WEB')
for p in sorted(out.iterdir()):
    print('%-12s %9d' % (p.name, p.stat().st_size))
print('Built', out)
