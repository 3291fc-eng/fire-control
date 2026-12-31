# Fire Control / Mayday Changelog

## 2026-11-16 12:40 (Europe/London) - Epsilon (Grok Bot)
- Created Notion page "Mayday Server & Fire Control - Full Reference" (private).
- Created Google Doc "Mayday - Handover Sheet" (+ PDF), linked from the Notion page.
- Wrote plain-text AI briefing MAYDAY-HANDOVER-FOR-AI.txt; copy on server at /root/MAYDAY-HANDOVER-FOR-AI.txt.
- Added HARD RULE to the briefing: read this changelog at the start of any work, and update it after every prompt.
- No server configuration changes.

## 2026-11-16 13:05 (Europe/London) - Claude Code (on Epsilon)
Request: delete the old Fire-Control.exe; online Fire Control and Sky Control to be replicas of the desktop versions.

PC
- Deleted the old install `%LOCALAPPDATA%\Programs\Fire Control\` (Fire-Control.exe 1.0, 12 MB). Shortcuts already pointed at the new `%LOCALAPPDATA%\Programs\FireControl\FireControl.exe`.
- Android app rebuilt as 3.1 (version code 4): `firecontrol_git\FireControl.apk`. Installs over 3.0.

Mayday server (backups first, all at /root/*.pre-fc3; check.sh ALL PASS afterwards, RAM ~300/1536 MB)
- /fire/ (/srv/hub/www/fire/): replaced the older Mobile 2.0 build with the full desktop tab set (01 PPI ... 15 SOP / CONFIG): index.html, api.js, mobile.js, tabs.js (new), geo.json.
- /srv/hub/hub_api.py: /proxy allow-list extended for the new tabs (open-meteo, USGS, GDACS, Environment Agency, BBC, gov.uk, planespotters, airport-data.com); redirects now only followed to allow-listed hosts.
- /sky/ (mayday-sky): now runs the desktop Sky Control engine (sky-control-web.py) at /opt/mayday/skyweb/ instead of the 183-line sky.py. MemoryMax 60M -> 220M (uses ~75-90 MB). State in /var/lib/mayday-sky. Default site Home NN5 7HX. Old sky.py left in place for rollback.
- No Caddy, auth, firewall, WireGuard or sshd changes; no new public paths.
- Started server work log /root/MAYDAY-WORK-LOG.md. Updated the handover (Desktop copy and /root copy; previous /root copy saved as .pre-fc3). The Grok box copy (/workspace/mayday/) was NOT updated, because Claude Code can't reach that box.

Code (repo firecontrol_git, commit 416fcdc; mirrored to this folder)
- android/web_bundle.py + build_web.py: one builder for the APK and the hub web edition.
- android/web/fsc-console.html: HTML-escapes callsigns/types (hardening carried over from the hub copy).
- android/web/tabs.js: INT photo falls back to airport-data.com via adsbdb (planespotters returns 403 to the VPS IP); version string 3.1.
- android/src/.../MainActivity.java: allow airport-data.com hosts; UA 3.1.
- hub/: hub_api.py, mayday-sky.service, patch_sky.py, deploy_hub.ps1 (build + back up + deploy + check.sh).

Known
- adsb.lol rate-limits the VPS IP at times (HTTP 429); the picture falls back to adsb.fi automatically.
- Sky Control site/range are server-wide: a change made from any browser (guest included) applies to everyone.
- Browser test was run via an SSH tunnel to the real hub backends (Edge, phone and desktop sizes): 0 JS errors.


## 2026-11-19 07:45 (Europe/London) - Claude Code (on Epsilon)
Request: build a daily life tracker (food + macros, sleep, substances, mood, biomarkers), stored in a database, with weekly trends/summaries, usable on phone and laptop, hosted on the VPS.

New app - Life Tracker at https://mayday-hub.duckdns.org/life/ (mayday user only; guest gets 403)
- Source: C:\Users\test\OneDrive\Desktop\life tracker\ (life.py backend, web\index.html PWA, manifest.json, icons).
- Tabs: Today (food log with macro ring/targets, sleep, mood/energy/stress/focus 1-10, substances, body & biomarkers + custom markers, journal), Week (averages vs previous week, charts, substances, day table, journal), Trends (any metric over 2w-1y with 7-day average, mood correlations, monthly averages), Settings (targets, JSON/CSV export, install-to-phone steps).

Mayday server (backups at /root/*.pre-life; check.sh ALL PASS; RAM 255/1536 MB)
- /opt/mayday/life/ (life.py + web/). New unit mayday-life.service on 127.0.0.1:8092, DynamicUser, MemoryMax 80M (~11 MB used). DB /var/lib/private/mayday-life/life.db (SQLite).
- Caddyfile: redir /life -> /life/; handle_path /life/* -> 127.0.0.1:8092; /life /life/* added to @guestlocked.
- /srv/hub/www/index.html: new "Life Tracker" tile.
- /opt/mayday/check.sh: mayday-life service, :8092 local + localhost-only, /life/ 401, guest /life/ 403.
- /opt/mayday/status/status.py: "Life Tracker" added to service list.
- /etc/cron.daily/mayday-life-backup: daily SQLite copy to /root/life-backups (14 kept).
- Updated /root/MAYDAY-WORK-LOG.md and the handover (/root copy + Desktop copy; previous /root copy saved as .pre-life).
- No auth, firewall, WireGuard or sshd changes. Tested against a throwaway instance with seeded data (since deleted); the live DB starts empty.

## 2026-11-19 08:30 (Europe/London) - Claude Code (on Epsilon)
Request: give the Life Tracker a food database and barcode scanning.

Life Tracker (https://mayday-hub.duckdns.org/life/) - source C:\Users\test\OneDrive\Desktop\life tracker\
- Food search box on Today: results from My foods, past log entries, ~170 built-in common foods (generic_foods.json, per 100 g) and Open Food Facts online (re-ranked: all words matched, UK products first).
- Portion picker: servings or grams; calories/macros calculated automatically and still editable.
- 📷 Scan: camera barcode scanner (native BarcodeDetector on Android Chrome, ZXing fallback for iPhone/desktop) plus type-in barcode. Lookup order: My foods -> local cache -> Open Food Facts.
- Unknown barcodes: enter from the label once with "Save to My foods" (auto-ticked) and it's remembered by barcode. My foods list (with delete) in Settings.

Mayday server (backups /root/life.pre-food, /root/life.db.pre-food, /root/MAYDAY-HANDOVER-FOR-AI.txt.pre-food; check.sh ALL PASS)
- /opt/mayday/life/life.py: new tables product + myfood; endpoints /api/foods/search, /api/foods/online, /api/foods/barcode, /api/myfoods, /api/myfood. mayday-life restarted.
- New /opt/mayday/life/generic_foods.json and web/zxing.min.js (@zxing/library 0.21.3, self-hosted).
- mayday-life now makes outbound HTTPS calls to world.openfoodfacts.org and search.openfoodfacts.org.
- No Caddy, auth, firewall, WireGuard or sshd changes. Work log and handover (both copies) updated.
- Tested on a throwaway instance with an automated browser script (since deleted). The live camera scan couldn't be tested from here (no camera in headless Edge).

## 2026-11-19 09:15 (Europe/London) - Claude Code (on Epsilon)
Request: add every relevant metric (plus things not thought of), match the colour scheme to the WT logo and add the logo, and write a guide file with all links/details.

Life Tracker v3 (https://mayday-hub.duckdns.org/life/) - source C:\Users\test\OneDrive\Desktop\life tracker\
- 33 new daily metrics: extra sleep (time to fall asleep, wakings, nap, deep, REM), mind (anxiety, motivation, productivity, social connection, libido, overall day), symptoms & pain (symptom chips, pain, digestion, bowel), vitals (body temp, SpO2, resp rate, waist, muscle mass), training (active kcal, distance, RPE, mobility, workout type), lifestyle (outdoors, screen time, meditation, reading, work hours, first/last meal -> eating window), daily habits checklist.
- New: automatic local weather (Open-Meteo), estimated burn / energy balance / BMI / protein g/kg / kg to goal (needs profile in Settings), logging streak, bedtime consistency, habit %, Week habits/symptoms/weather sections, Trends correlation explorer with any outcome and "day before" mode, collapsible Today cards, editable habit/symptom lists.
- Theme changed to black/gold/purple; WT logo (from G:\My Drive\...\04 Media Gallery\1292.jpg) in the header and as app/home-screen icons.
- New guide: Desktop\life tracker\LIFE-TRACKER-GUIDE.md (links, login location, install, every metric, tabs, file/server locations, backups/restore, deploy, troubleshooting, API).

Mayday server (backups /root/life.pre-v3, /root/life.db.pre-v3, /root/MAYDAY-HANDOVER-FOR-AI.txt.pre-v3; check.sh ALL PASS; RAM 263/1536 MB)
- /opt/mayday/life/: life.py, web/index.html, manifest.json, new logo/icon PNGs (icon.svg removed). mayday-life restarted; DB auto-migrated (day table 24 -> 57 columns; tested on a copy first) + new weather table.
- mayday-life now also calls api.open-meteo.com / archive-api.open-meteo.com (location rounded to ~1 km).
- No Caddy, auth, firewall, WireGuard or sshd changes. Work log + handover (both copies) updated. Tested on a throwaway seeded instance (deleted).

## 2026-11-19 10:30 (Europe/London) - Claude Code (on Epsilon)
Request: review everything, move Life Tracker to the top, re-review/add metrics, split into start of day / end of day, better GUI, track previous days and monitor trends in the app.

Hub
- Life Tracker tile moved to first position on https://mayday-hub.duckdns.org/ (/srv/hub/www/index.html; backup /root/index.html.pre-lifetop).

Life Tracker v4 (https://mayday-hub.duckdns.org/life/) - source C:\Users\test\OneDrive\Desktop\life tracker\
- Today split into Start of day (sleep, morning check-in, morning vitals) / Through the day (food, substances, water) / End of day (how was today, activity, lifestyle, symptoms, habits, journal). Sticky selector with progress counts; opens on the right part by time of day; direct links #am #day #pm.
- New metrics: mood/energy/anxiety on waking (separate from end-of-day values), rested/ready, muscle soreness, sleep score (watch), today's intention, cravings/hunger, deep work hours, sauna/heat, cold exposure, best part of today. Labels clarified (fasting glucose, mood today overall, etc.).
- 7-day averages shown beside every field while logging.
- New History tab: month calendar coloured by any metric (or how much was logged), tap any day to open/edit it; diary list of each day's summary + highlight/notes.
- Trends: overlay a second metric (own scale); correlation outcomes include morning metrics.
- Bug fixed: a value typed just before switching day could be saved onto the new day; now saved to the right day, also on app close.
- Guide updated: Desktop\life tracker\LIFE-TRACKER-GUIDE.md.

Mayday server (backups /root/life.pre-v4, /root/life.db.pre-v4, /root/MAYDAY-HANDOVER-FOR-AI.txt.pre-v4; check.sh ALL PASS; RAM 262/1536 MB)
- /opt/mayday/life/life.py + web/index.html deployed; mayday-life restarted; live DB auto-migrated (day 57 -> 69 columns, existing entries kept).
- No Caddy, auth, firewall, WireGuard or sshd changes. Work log + handover (both copies) updated. Tested on a throwaway seeded instance (deleted).

## 2026-11-21 11:45 (Europe/London) - Claude Code (on Epsilon)
Request: install Fire Control on the Dell antiX PC (192.168.7.95, antiX-26 32-bit, 1024x600) and run it full screen.

Dell antiX (no internet on that machine; no Mayday/VPS changes)
- Installed python3-tk, python3.13-tk, blt, tk8.6-blt2.5 (i386 debs downloaded on Epsilon, copied over, dpkg -i --force-depends; tkinter import OK).
- Fire Control 1.0 source FireControl.pyw copied to /opt/firecontrol/ (+ firecontrol.ico). Pillow/websocket not installed (optional: no photos/rain overlay/AIS ships).
- Launcher /usr/local/bin/firecontrol forces full screen after start (F11 toggles); menu entry + Desktop icon for user "user"; autostart line appended to /home/user/.desktop-session/startup (starts 5 s after login).
- Test run on the login screen X display ran 12 s with no errors. Feeds need internet, which the Dell currently lacks (eth0 gets no WAN/DNS from 192.168.7.1).

## 2026-11-21 12:00 (Europe/London) - Claude Code (on Epsilon)
Request: run Fire Control on the Dell antiX and lock it full screen, exhibit style.

Dell antiX (192.168.7.95) - exhibit mode, no Mayday/VPS changes
- New runit service /etc/sv/fckiosk (symlinked into /etc/runit/runsvdir/default/): starts Xorg :0 vt7 (-s 0 -dpms, no blanking) + /usr/local/bin/fc-xsession -> /usr/local/bin/firecontrol-kiosk (respawn loop, unclutter hides cursor) -> /usr/local/bin/firecontrol (borderless window covering the screen; F11/Esc/Alt-F4/close disabled). No window manager or panel.
- slimski login screen disabled (touch /etc/runit/runsvdir/default/slimski/down). Autologin attempt was reverted (slimski looped on pam_end errors); /etc/slimski.conf restored, backup /etc/slimski.conf.pre-exhibit. Removed the earlier autostart line from /home/user/.desktop-session/startup.
- Finding: running `xset` against this X server segfaults it, so blanking is disabled via Xorg flags instead.
- Verified by screenshot: Fire Control fills the 1024x600 screen. Shows NO AIR PICTURE because the Dell has no internet.
- Stop/maintain (ssh root): `sv stop fckiosk` (then `touch /home/user/.firecontrol-stop`); undo: `rm /etc/runit/runsvdir/default/fckiosk /etc/runit/runsvdir/default/slimski/down; reboot`.

## 2026-11-21 12:30 (Europe/London) - Claude Code (on Epsilon)
Request: close Fire Control on the Dell antiX.
- Dell kiosk stopped and disabled (/etc/sv/fckiosk/down created, ~/.firecontrol-stop set); slimski login screen re-enabled (down file removed). Fire Control stays installed in /opt/firecontrol (run /usr/local/bin/firecontrol from the desktop; it is still the locked full-screen version - remove the kiosk lock lines in that launcher if a normal window is wanted). No Mayday/VPS changes.
