"""Regression checks for 1.13: imports the real module (it only starts the UI from main())."""
import importlib.machinery
import importlib.util
import json
import os
import sys
import tempfile
import time

os.environ['APPDATA'] = tempfile.mkdtemp()
path = r'C:\Users\test\SkyControl\v1.13\SkyControl.pyw'
ld = importlib.machinery.SourceFileLoader('sc', path)
spec = importlib.util.spec_from_loader('sc', ld)
sc = importlib.util.module_from_spec(spec)
sys.modules['sc'] = sc
ld.exec_module(sc)
ok = bad = 0


def check(name, got, want):
    global ok, bad
    if got == want:
        ok += 1
    else:
        bad += 1
        print('FAIL', name, 'got', repr(got), 'want', repr(want))


# ICAO table: sorted, non-overlapping, known allocations, nested blocks
b = sc.ICAO_BLOCKS
check('table sorted/disjoint', all(x[1] < y[0] for x, y in zip(b, b[1:])), True)
for hx, want in (('43C6F2', 'United Kingdom'), ('400000', 'Bermuda'), ('AE1234', 'United States'), ('505C00', 'Slovakia'),
                 ('511000', 'Estonia'), ('502C00', 'Latvia'), ('708000', 'Laos'), ('150000', 'Russia'), ('780000', 'China'),
                 ('~400abc', ''), ('3C1234', 'Germany'), ('480000', 'Netherlands')):
    check('icao ' + hx, sc.icao_country(hx), want)
for n in sc.NATO_STATES | sc.AUTO_SUSPECT_STATES | sc.AUTO_NEUTRAL_STATES:
    check('state name exists ' + n, n in {x[2] for x in b}, True)

# Recognition
now = time.time()
R = lambda **k: sc.recognise(dict({'hex': '43c000', 'first': now - 100}, **k), {}, now)
check('uk mil', R(mil=True), 'ASF')
check('ru mil', R(hex='150000', mil=True), 'SUS')
check('swiss mil', R(hex='4b0000', mil=True), 'NEU')
check('civil', R(flight='BAW1'), 'NEU')
check('anon', R(hex='~43c000', flight='X'), 'UNK')
check('no id', R(), 'UNK')
check('new', R(first=now), 'PND')
check('override', sc.recognise({'hex': '43c000', 'mil': True}, {'43c000': 'HOS'}, now), 'HOS')
check('never auto hostile', all(R(hex=h, mil=m) not in ('HOS', 'FRD') for h in ('150000', '43c000', '~000001', 'f00000') for m in (True, False)), True)

# Aspect: site at origin, target due north (brg 0)
check('hot', sc.aspect_text(180, 0), 'HOT')
check('drag', sc.aspect_text(0, 0), 'DRAG')
check('beam', sc.aspect_text(90, 0), 'BEAM')
check('flank', sc.aspect_text(135, 0), 'FLANK')
check('braa', sc.braa_text({'rng': 16.2, 'brg': 234.0, 'alt': 17000, 'gs': 300, 'trk': 54.0}), '234/16 ANG 17 HOT')
c = sc.cpa_to_site({'x': 0.0, 'y': 60.0, 'gs': 360.0, 'trk': 180.0})
check('cpa head-on', (round(c[0], 3), round(c[1])), (0.0, 600))
check('cpa opening', sc.cpa_to_site({'x': 0.0, 'y': 60.0, 'gs': 360.0, 'trk': 0.0}), None)

# OpenSky adapter
d = {'time': 1000, 'states': [['43c000', 'RRR123  ', 'United Kingdom', 990, 1000, -1.0, 52.0, 3048.0, False, 100.0, 90.0, 5.0, None, 3100.0, '7001', False, 0],
                              ['abc123', None, 'US', None, 1000, None, None, None, True, 0.0, None, None, None, None, None, False, 0]]}
rows, _ = sc.normalize(sc.opensky_to_readsb(d), 'OpenSky', 1000.0)
check('os rows', len(rows), 2)
check('os alt ft', round(rows[0]['alt']), 10000)
check('os gs kt', round(rows[0]['gs']), 194)
check('os fpm', round(rows[0]['vr']), 984)
check('os callsign', rows[0]['flight'], 'RRR123')
check('os ground', rows[1]['ground'], True)
check('os no pos', rows[1]['lat'], None)
check('os null states', sc.opensky_to_readsb({'time': 1, 'states': None})['ac'], [])

# SIGMET parsing, including nested AREAS and expiry
pts = [{'lat': 52, 'lon': -1}, {'lat': 53, 'lon': -1}, {'lat': 53, 'lon': 0}]
far = [{'lat': -30, 'lon': 100}, {'lat': -31, 'lon': 100}, {'lat': -31, 'lon': 101}]
sig = sc.parse_sigmets([{'firId': 'EGTT', 'seriesId': 'A1', 'hazard': 'TS', 'coords': pts, 'validTimeTo': now + 99, 'validTimeFrom': 1},
                        {'firId': 'XXXX', 'seriesId': 'B', 'hazard': 'VA', 'coords': far, 'validTimeTo': now + 99, 'validTimeFrom': 1},
                        {'firId': 'OLD', 'seriesId': 'C', 'hazard': 'TS', 'coords': pts, 'validTimeTo': now - 99, 'validTimeFrom': 1},
                        {'firId': 'NEST', 'seriesId': 'D', 'hazard': 'ICE', 'coords': [pts, far], 'validTimeTo': now + 99, 'validTimeFrom': 1}],
                       52.3, -0.8, 400, now)
check('sigmet filter', sorted(x['hazard'] for x in sig), ['ICE', 'TS'])

# Settings migration keeps operator data, adopts new look, survives a second pass
raw = {'schema': 12, 'scheme': 'GREEN', 'colour_mode': 'altitude', 'watchlist': ['4009DB'], 'ais_key': 'k', 'range_nm': 25, 'last_tab': 5,
       'location': {'lat': 52.3, 'lon': -0.79, 'label': 'Sywell'}, 'geometry': '1280x800+-8+0', 'units': {'alt': 'ft', 'spd': 'kt', 'dist': 'mi'}}
m = sc.sanitize_settings(raw)
check('mig scheme', m['scheme'], 'RAF')
check('mig colour', m['colour_mode'], 'ident')
check('mig watch', m['watchlist'], ['4009DB'])
check('mig key', m['ais_key'], 'k')
check('mig range', m['range_nm'], 25)
check('mig units', m['units']['dist'], 'mi')
check('mig tab', m['last_tab'], 0)
check('mig bull at site', m['bullseye']['lat'], 52.3)
check('mig geometry kept', m['geometry'], '1280x800+-8+0')
m['scheme'] = 'AMBER'
m['last_tab'] = 4
m2 = sc.sanitize_settings(json.loads(json.dumps(m)))
check('2nd pass scheme', m2['scheme'], 'AMBER')
check('2nd pass tab', m2['last_tab'], 4)
check('bad override dropped', sc.sanitize_settings({'schema': 13, 'ident_override': {'abc': 'NOPE', 'def': 'HOS'}})['ident_override'], {'def': 'HOS'})

# Review findings
import re
geom = re.fullmatch(r'(\d+)x(\d+)\+?(-?\d+)\+?(-?\d+)', '1280x800+-8+-30')
check('negative geometry', (int(geom.group(3)), int(geom.group(4))), (-8, -30))
check('osgb district not grid', re.fullmatch(r'[HJNOST][A-HJ-Z](?:\d{2}){2,5}', 'NN12'), None)
check('osgb still parses', bool(re.fullmatch(r'[HJNOST][A-HJ-Z](?:\d{2}){2,5}', 'SP7362')), True)
check('royal maroc', sc.special_note('ROYAL AIR MAROC', ''), '')
check('us steel', sc.special_note('UNITED STATES STEEL', ''), '')
check('schleicher', sc.special_note('SCHLEICHER GMBH', ''), '')
check('hle callsign', sc.special_note('', 'HLE12'), 'Helimed')
check('police', sc.special_note('NPAS POLICE', ''), 'Police ASU, National Police Air Service')
check('rfr raf', sc.callsign_unit('RFR1234'), 'RAF')
import xml.etree.ElementTree as ET
feed = ET.fromstring('<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>x</title><updated>0001-01-01T00:00:00Z</updated></entry></feed>')
check('pre-1970 news', sc.parse_feed(feed, 'https://a.b/c')[0]['ts'], None)
check('speed kmh', sc.spd_val(400, 'kmh'), '741')
check('speed kt', sc.spd_val(400, 'kt'), '400')
check('speed none', sc.spd_val(None, 'kt'), '')

# Track quality bounds
check('tq none', sc.track_quality({}, now), 0)
check('tq best', sc.track_quality({'pos_time': now - 1, 'srcs': {'a': now, 'b': now}, 'src_type': 'adsb_icao'}, now), 7)
check('tq mlat lower', sc.track_quality({'pos_time': now - 1, 'srcs': {'a': now}, 'src_type': 'mlat'}, now), 5)
print('PASSED %d  FAILED %d' % (ok, bad))
sys.exit(1 if bad else 0)
