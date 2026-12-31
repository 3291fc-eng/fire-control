"""Make the Sky Control web edition work behind Caddy's /sky/ prefix: its browser API calls become relative.
Usage: patch_sky.py <sky-control-web.py> <output file>"""
import pathlib
import sys

src, dst = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
s = src.read_text(encoding='utf-8')
n = s.count('api("/api/')
if n != 10:
    sys.exit('expected 10 api("/api/ calls, found %d - sky-control-web.py changed, review the patch' % n)
dst.parent.mkdir(parents=True, exist_ok=True)
dst.write_text(s.replace('api("/api/', 'api("api/'), encoding='utf-8', newline='\n')
print('patched', n, 'API calls ->', dst)
