// Prefix every log line (server + lib modules) with an ISO timestamp so
// logs/out.log and logs/err.log can be read against real time.
for (const level of ['log', 'info', 'warn', 'error']) {
  const orig = console[level].bind(console);
  console[level] = (...args) => orig(`[${new Date().toISOString()}]`, ...args);
}

// Last-resort guards. A stray rejected promise is logged, not fatal. A truly
// uncaught exception leaves the process in an unknown state, so log it and
// exit non-zero — launchd's KeepAlive (Crashed / non-successful exit) then
// restarts the dashboard within ~10s.
process.on('unhandledRejection', (err) => {
  console.error('[process] unhandled promise rejection:', err && err.stack ? err.stack : err);
});
process.on('uncaughtException', (err) => {
  console.error('[process] uncaught exception, exiting so launchd restarts the dashboard:', err && err.stack ? err.stack : err);
  process.exit(1);
});

const express = require('express');
const config = require('./lib/config');
const weather = require('./lib/weather');
const calendar = require('./lib/calendar');
const photos = require('./lib/photos');
const reminders = require('./lib/reminders');

// Bumped alongside the ?v=N cache-busting query string on every deploy, so
// app.js can detect it's running a stale copy and self-reload instead of
// relying on someone noticing nothing changed and manually refreshing.
const ASSET_VERSION = 122;

const app = express();
app.use(express.json({ limit: '256kb' }));
// Photos are served from the photo module's cache directory (the same
// public/photos-cache by default).
app.use('/photos-cache', express.static(photos.CACHE_DIR, { maxAge: 0 }));
app.use(express.static(__dirname + '/public', {
  maxAge: 0,
  setHeaders: (res, path) => {
    // The HTML shell must never be served stale, or it'll keep referencing
    // old cache-busted asset URLs forever.
    if (path.endsWith('.html')) res.setHeader('Cache-Control', 'no-store');
  },
}));

app.get('/api/weather', (req, res) => res.json(weather.getCached()));
app.get('/api/calendar', (req, res) => res.json(calendar.getCached()));
// One month for the fullscreen grid, fetched from iCloud on demand and cached.
app.get('/api/calendar/month', async (req, res) => {
  try {
    const ym = String(req.query.ym || '');
    const data = await calendar.getMonth(ym, { force: req.query.refresh === '1' });
    if (req.query.prefetch) calendar.prefetchMonth(String(req.query.prefetch));
    res.json(data);
  } catch (err) {
    if (err.code === 'bad_request') return res.status(400).json({ error: err.message });
    console.error('[api] /api/calendar/month failed:', err.message);
    res.status(500).json({ error: err.message });
  }
});
app.get('/api/reminders', (req, res) => res.json(reminders.getCached()));
app.get('/api/photos', (req, res) => {
  if (req.query.check === '1') photos.checkSoon();
  res.json(photos.getCached());
});
app.get('/api/health', (req, res) => res.json({ ok: true, time: new Date().toISOString() }));
// One place to see every integration's freshness and last error.
app.get('/api/status', (req, res) => {
  const pick = (s, extra) => ({ updatedAt: s.updatedAt || null, lastSuccessAt: s.lastSuccessAt || null, error: s.error || null, ...extra });
  const w = weather.getCached();
  const c = calendar.getCached();
  const r = reminders.getCached();
  const p = photos.getCached();
  res.json({
    time: new Date().toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
    integrations: {
      weather: pick(w, { hasForecast: !!w.current }),
      calendar: pick(c, { events: (c.events || []).length, ...calendar.monthStatus() }),
      reminders: pick(r, { reminders: (r.reminders || []).length, warnings: r.warnings || [] }),
      photos: pick(p, {
        source: p.source || null,
        items: p.count || 0, photos: p.photos != null ? p.photos : (p.count || 0), videos: p.videos || 0, videosPlayable: p.videosPlayable || 0,
        albumCount: p.albumCount != null ? p.albumCount : null,
        lastCheckAt: p.lastCheckAt || null, lastChangeAt: p.lastChangeAt || null,
        warnings: p.warnings || [],
      }),
    },
  });
});
app.get('/api/version', (req, res) => res.json({ version: ASSET_VERSION }));
app.get('/api/settings', (req, res) => {
  const c = config.get();
  res.json({ photoDisplaySeconds: c.photoDisplaySeconds || 25 });
});

// All calendar/reminders writes are plain POST (never PUT/DELETE-with-body) —
// this iPad's old WebKit build has repeatedly shown method/body-handling
// quirks this session, so write endpoints stick to the one method everything
// already trusts.
function handleWrite(fn) {
  return async (req, res) => {
    try {
      const result = await fn(req.body || {});
      res.json(result);
    } catch (err) {
      if (err.code === 'conflict') return res.status(409).json({ error: 'conflict' });
      if (err.code === 'bad_request') return res.status(400).json({ error: err.message });
      if (err.code === 'not_found') return res.status(404).json({ error: err.message });
      console.error(`[api] ${req.path} write failed:`, err.message);
      res.status(500).json({ error: err.message });
    }
  };
}

app.post('/api/calendar/events', handleWrite((body) => calendar.createEvent(body)));
app.post('/api/calendar/events/update', handleWrite((body) => calendar.updateEvent(
  { url: body.url, etag: body.etag, icsRaw: body.icsRaw },
  { title: body.title, start: body.start, end: body.end, allDay: body.allDay, location: body.location }
)));
app.post('/api/calendar/events/delete', handleWrite((body) => calendar.deleteEvent({ url: body.url, etag: body.etag })));

app.post('/api/reminders', handleWrite((body) => reminders.createReminder({ title: body.title, listName: body.listName })));
app.post('/api/reminders/update', handleWrite((body) => reminders.updateReminder(
  { recordName: body.recordName },
  { title: body.title, completed: body.completed }
)));
app.post('/api/reminders/delete', handleWrite((body) => reminders.deleteReminder({ recordName: body.recordName })));

// Unknown API paths and malformed JSON bodies get a clean JSON error instead
// of Express's default HTML page / stack trace.
app.use('/api', (req, res) => res.status(404).json({ error: `no such endpoint: ${req.method} ${req.path}` }));
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'request body is not valid JSON' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'request body too large' });
  console.error('[api] unexpected error:', err && err.stack ? err.stack : err);
  res.status(500).json({ error: 'internal error' });
});

function scheduleRefresh(name, fn, minutes) {
  const run = () => fn().catch((err) => console.error(`[${name}] unexpected error:`, err));
  run();
  setInterval(run, Math.max(1, minutes) * 60 * 1000);
}

const cfg = config.get();
const refreshCfg = cfg.refresh || {};

scheduleRefresh('weather', weather.refresh, refreshCfg.weatherMinutes || 20);
// Full refresh is now just a slow safety net — the real responsiveness comes
// from the cheap ctag-check interval below, which is safe to run far more
// often since it never fetches full event bodies unless something changed.
scheduleRefresh('calendar', calendar.refresh, refreshCfg.calendarMinutes || 10);
const calendarCheckMs = Math.max(5, refreshCfg.calendarCheckSeconds || 15) * 1000;
setInterval(() => {
  calendar.checkAndRefresh().catch((err) => console.error('[calendar-check] unexpected error:', err));
}, calendarCheckMs);
scheduleRefresh('reminders', reminders.refresh, refreshCfg.remindersMinutes || 2);
// New album items are picked up within refresh.photosMinutes (default 15;
// set it in config.json), plus a throttled check whenever the page loads.
scheduleRefresh('photos', photos.refresh, refreshCfg.photosMinutes || 15);

// PORT (environment) overrides config.json's port.
const port = Number(process.env.PORT) || cfg.port || 8080;
const server = app.listen(port, () => {
  console.log(`frame-dashboard listening on http://0.0.0.0:${port}`);
  console.log(`config: ${config.CONFIG_PATH}`);
});
server.on('error', (err) => {
  console.error(`[server] could not listen on port ${port}: ${err.message}`);
  process.exit(1);
});
