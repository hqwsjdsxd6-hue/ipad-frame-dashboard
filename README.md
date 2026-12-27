# iPad frame dashboard (unofficial, self-hosted)

A local **kiosk dashboard** for an old iPad: a full-screen family photo slideshow with a clock, weather, an "Up Next" calendar agenda
with a full-screen month view, and a Reminders / groceries card. Built to turn an old iPad into a wall or counter picture frame
that you control, instead of a subscription frame.

It is a small Node.js server that runs on a Mac (or any always-on computer) in your home, plus a plain HTML/CSS/JS page that the iPad shows.
No cloud service of ours is involved: the server talks to Apple (iCloud calendar, shared photo album) and to Open-Meteo (weather, no key) from your own network.

> **Unofficial.** Not affiliated with or endorsed by Apple. "iPad", "iCloud", "Safari" and "Reminders" are Apple trademarks, used here only to say what this works with.
> It relies on **undocumented iCloud web endpoints** for the shared photo album, which can change without notice. You use it at your own risk.

## What it does

- **Photos:** a full-screen slideshow of an iCloud **shared album** (photos and videos). Portrait photos stay whole over soft blurred bars made from the photo itself;
  a fresh shuffle every pass; new photos join the running slideshow without a reload. Videos play muted with a small sound toggle. Slightly dimmer at night.
- **Clock and weather:** current conditions, forecast and detail pages, from Open-Meteo (free, no API key).
- **Calendar:** an "Up Next" agenda for the next 7 days and a full-screen month grid. Read **and write**: add, edit and delete events from the iPad. Optional US holidays. Optional colour rules by title.
- **Reminders:** a card (for example Groceries) plus a full view of the lists you pick. Add, tick off, edit and delete. *(macOS host only, see below.)*
- **Self-healing:** each integration refreshes on its own timer, keeps showing the last good data when a request fails, and says so. The page reloads itself after an update and once a night.

## What it was tested on (one setup)

| | |
|---|---|
| iPad | iPad Pro 12.9-inch (1st generation), Guided Access kiosk. Code comments mention iPadOS 15.8 and 16, so it is a 15.x/16.x release; I did not read the exact version off the iPad. |
| Server | Intel MacBook Pro, macOS 12, Node.js 22, run as a per-user `launchd` job |
| Photos | about 1,000 photos and 30 short videos in one shared album |

Other iPads/browsers probably work for the display side (the page is deliberately plain), but only the above was tested. An old iPad is the point: the front end avoids new browser features.

## What you need

- An always-on **Mac** (recommended; it is the only host that can read Reminders) or a Linux box (everything except Reminders). Node.js 18+ (22 tested).
- An iPad, on the same Wi-Fi as the server.
- Optional, by feature:
  - **Photos:** an iCloud shared album with *Public Website* on.
  - **Calendar:** an Apple ID and an **app-specific password** (never your real password).
  - **Reminders:** a Mac signed into the same iCloud account, with Xcode command-line tools (`swiftc`) to build the helper.
  - **Weather:** just your latitude/longitude.

Any integration you don't configure is simply skipped (its card shows an error or stays empty); the rest keep working.

## 1. Install and first run

```bash
git clone <this repository> ipad-frame-dashboard && cd ipad-frame-dashboard
npm ci                                  # installs express, ical.js, tsdav
cp config.example.json config.json      # config.json is git-ignored: it will hold secrets
chmod 600 config.json
# edit config.json (see below), then:
node server.js                          # listens on port 8080 by default
```

Open `http://localhost:8080` in a browser to check it, and `http://localhost:8080/api/status` to see the health of every integration.
Give the server computer a **fixed address** in your router so the iPad can always find it.

## 2. Configure (`config.json`)

`config.json` holds your accounts and location, so **never commit, paste or share it**. It is read at startup: restart after editing.

| Key | What it does |
|---|---|
| `port` | Port to listen on (default 8080). |
| `location` | `lat` and `lon` (decimal degrees) for the weather, and an optional `label`. |
| `icloudCalendars[]` | One entry per Apple ID: `name`, `username` (Apple ID), `appSpecificPassword`, `color`, `calendarNames` (which calendars to show; leave out for all), `writeCalendar` (where new events from the iPad go; defaults to the first name in `calendarNames`). |
| `calendarLookAheadDays` | How far ahead the agenda syncs in the background (the month grid fetches on demand). |
| `icloudReminders` | `listNames` (Reminders lists to read, by exact name), `listColors`, `cardLists` (which lists appear on the home card; leave out for all), `fullViewLists`. |
| `eventColorRules[]` | `{ "match": "birthday", "color": "#BF5AF2" }`: events whose title contains `match` use that colour. |
| `usHolidays` | `enabled`, `color`, `observances`. |
| `sharedAlbumToken` | Your shared album's public link (see below). |
| `refresh` | Minutes/seconds per integration: `weatherMinutes`, `calendarMinutes`, `calendarCheckSeconds`, `remindersMinutes`, `photosMinutes`. |
| `photoDisplaySeconds` | Seconds each photo is shown. |

### Photos: the iCloud shared album link

1. In Photos (iPhone, iPad or Mac) open a **shared album** (or make one and add photos).
2. Open its sharing settings (the people icon) and turn **Public Website** on.
3. Choose **Share Link** / **Copy Link** and paste it into `sharedAlbumToken`. Both forms work:
   `https://www.icloud.com/sharedalbum/#B0…` (classic) and `https://www.icloud.com/shared/…` / `https://photos.icloud.com/shared/album/<id>` (newer).

**Treat the link like a password**: anyone with it can see the album. The server downloads the album into `public/photos-cache/` (about 1 GB for 1,000 photos),
checks for changes every `photosMinutes` (and, at most every 2 minutes, when the page loads), and keeps showing the cached photos if iCloud is unreachable.
Safety rails: an album that suddenly looks much smaller is treated as a bad reply and ignored until it repeats three times; files are written atomically.
To change albums without a blank frame, use `node scripts/album-switch.js prepare <link>` and then `switch <link>`.

### Calendar: iCloud app-specific password

1. Go to appleid.apple.com, sign in, **Sign-In and Security → App-Specific Passwords**, and generate one (name it "frame dashboard").
2. Put your Apple ID in `username` and that password in `appSpecificPassword`. You can revoke it there at any time.
3. Create your calendars in the Calendar app first and list the ones to show in `calendarNames`; pick one for `writeCalendar`.

The server logs in once, keeps the connection, and every 15 seconds does one tiny "has anything changed?" request. Event writes go only to `https://*.icloud.com` addresses and are never retried automatically.

### Reminders (macOS host only)

Reminders is read through Apple's EventKit with a small Swift helper, so the Mac must stay **signed into the same iCloud account** and **logged in** (no web login to expire).

```bash
swiftc -O bin/reminders_helper.swift -o bin/reminders_helper
```

The first run asks for Reminders access; allow it (System Settings → Privacy & Security → Reminders; on older macOS: System Preferences → Security & Privacy → Privacy → Reminders). The helper is unsigned, so its permission is tied to that path: always build to the same path.
List names in `icloudReminders.listNames` must match exactly; a list that is not found shows as a warning in `/api/status`.

### Weather

Set `location.lat` and `location.lon`. Open-Meteo needs no account or key.

## 3. Keep it running (macOS `launchd`)

```bash
mkdir -p logs
sed -e "s|__NODE__|$(command -v node)|g" -e "s|__DIR__|$PWD|g" launchd/com.example.framedashboard.plist.template \
  > ~/Library/LaunchAgents/com.example.framedashboard.plist
launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.example.framedashboard.plist
launchctl list | grep framedashboard                   # running? (PID in the first column)
launchctl kickstart -k gui/$(id -u)/com.example.framedashboard    # restart after a change
tail -n 50 logs/err.log                                # every line starts with a UTC timestamp
```

It runs as a *per-user* job (no `sudo`) so that Reminders access works; the user must stay logged in. *Undo:* `launchctl bootout gui/$(id -u)/com.example.framedashboard` and delete the plist.
On Linux use a `systemd` service that runs `node server.js` in this folder.

## 4. Set up the iPad as a kiosk

1. On the iPad, open **Safari** and go to `http://<SERVER-IP>:8080`.
2. **Share → Add to Home Screen** (this makes a chromeless full-screen web app). Open that icon once.
3. **Settings → Display & Brightness → Auto-Lock → Never.** Keep the iPad plugged in.
4. **Settings → Accessibility → Guided Access →** on, and set a passcode. In the web app, triple-click the Home/top button to start Guided Access (this locks the iPad to the dashboard).
5. To leave Guided Access: triple-click again and enter the passcode.

The page polls the server for a new version and reloads itself, reloads daily at 4 am, and pulling down from the top strip, the photo or the Weather card reloads it by hand.

## HTTP API (used by the page)

`GET /api/weather`, `/api/calendar`, `/api/reminders`, `/api/photos`, `/api/status`, `/api/health`, `/api/settings`, `/api/version`, and `/api/calendar/month?ym=2027-01`.
Writes are all `POST` (old iPad WebKit is unreliable with other methods): `/api/calendar/events[/update|/delete]` and `/api/reminders[/update|/delete]`.
When you change files in `public/`, bump `ASSET_VERSION` in **both** `server.js` and `public/app.js`, and the `?v=` in `public/index.html`, so open pages reload.

## Troubleshooting

Start with `curl -s localhost:8080/api/status` and `tail logs/err.log`.

- **Nothing loads on the iPad:** is the job running (`launchctl list`)? Is the Mac awake and logged in? Is the IP still the same?
- **Calendar `Invalid credentials` / 401:** the app-specific password was revoked or changed: make a new one.
- **Calendar 5xx / network error:** an iCloud hiccup; it retries with backoff and keeps the last events.
- **Reminders "access not granted":** allow it under Privacy & Security → Reminders.
- **Reminders "list … not found":** the list was renamed or deleted; fix `listNames`.
- **Photos `webstream http 404`:** Public Website was turned off, or the link is wrong or incomplete.
- **Photos "album shrank … treating as a bad response":** normal protection; if the album really shrank it is accepted after 3 checks.

## Security: read this

- The dashboard has **no login**. Anyone on your network who can reach the port can see your photos, calendar and reminders, and can **add, edit and delete** calendar events and reminders. Run it only on a network you trust, never port-forward it, and put it on a separate network from guests and smart-home gadgets if you can.
- `config.json` holds an **app-specific password** and your album link in plain text. Keep it `chmod 600`, out of backups you share, and out of any repository (it is in `.gitignore`).
- The page is served over plain HTTP on your LAN.

## Known limits

- Only tested on the setup above. The undocumented Apple endpoints may change.
- Reminders needs macOS. HEIC photos are converted with macOS `sips`; other systems would need another converter (Apple's JPEG versions are used when available).
- The author's automated end-to-end tests are not included: they were written against one household's accounts.

## Using Claude (Claude Code) to set it up with you

See [`docs/CLAUDE_PROMPT.md`](docs/CLAUDE_PROMPT.md) for a ready-to-paste prompt that makes Claude explain each step, keep your secrets out of the chat, and wait for your OK before it changes anything.

## License

MIT. See `LICENSE`.
