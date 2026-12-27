const crypto = require('crypto');
const { DAVClient } = require('tsdav');
const ICAL = require('ical.js');
const config = require('./config');
const holidays = require('./holidays');

let state = { events: [], updatedAt: null, lastSuccessAt: null, error: null };

// Cheap-check support: a full refresh fetches every event body in the whole
// look-ahead window (expensive), but CalDAV's collection ctag changes
// whenever *anything* in the calendar changes and costs only one small
// depth-0 PROPFIND per calendar to read. The calendar objects (with the ctag
// seen at the last full refresh) are kept per account index so the frequent
// check can ask the server "has this ctag moved?" without re-listing
// calendars or re-running discovery.
let trackedCalendars = {};
let lastGoodEvents = {};

// ---------------------------------------------------------------------------
// Connection hardening.
//
// Root cause of the old "cannot find homeUrl" errors: every call (including
// the ctag check every 15s) built a brand-new DAVClient and ran a full
// tsdav login(), i.e. iCloud service discovery (.well-known + root +
// principal + calendar-home-set PROPFINDs) and then a full fetchCalendars
// (one extra PROPFIND per calendar, ~10 here) — roughly 15 requests to
// iCloud every 15 seconds. Whenever any discovery step hiccuped (a transient
// iCloud 5xx/throttle or a dropped connection), tsdav surfaced it only as the
// generic "cannot find homeUrl" / "fetch failed", the check then forced a
// full refresh on top (doubling the load during an outage), and nothing ever
// backed off.
//
// Now: one logged-in client per account is cached and reused, so discovery
// runs once and again only after a failure (the cached session is dropped and
// rediscovered with one retry). The ctag check is one small PROPFIND per
// tracked calendar, backs off exponentially while failing, and never forces a
// refresh on error. Every request has a timeout, and failures are logged with
// the step that failed and the HTTP status / network error behind it.
// ---------------------------------------------------------------------------
const REQUEST_TIMEOUT_MS = 20000;
const RETRY_DELAY_MS = 2000;
const CHECK_BACKOFF_BASE_MS = 30 * 1000;
const CHECK_BACKOFF_MAX_MS = 10 * 60 * 1000;

const sessions = new Map(); // accountKey -> { client, diag }
const checkHealth = new Map(); // accountKey -> { failures, nextAt }

// Keyed on a hash so a credential change in config.json gets a fresh session;
// the credentials themselves are never logged.
function accountKey(accountCfg) {
  return crypto.createHash('sha256')
    .update(`${accountCfg.username}\0${accountCfg.appSpecificPassword}`)
    .digest('hex')
    .slice(0, 16);
}

function accountLabel(accountCfg) {
  return accountCfg.name ? `${accountCfg.name} (${accountCfg.username})` : accountCfg.username;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// fetch wrapper: adds a per-request timeout and records the non-OK statuses /
// network errors seen, so a failure message can say what the server actually
// did. Records host + path shape only (no query, no headers, no auth).
function makeDiagFetch(diag) {
  return async (url, init = {}) => {
    let where;
    try {
      const u = new URL(String(url));
      where = `${init.method || 'GET'} ${u.host}${u.pathname.replace(/\/\d{5,}\//, '/<id>/')}`;
    } catch (e) {
      where = `${init.method || 'GET'} <url>`;
    }
    try {
      const res = await fetch(url, { ...init, signal: init.signal || AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
      // tsdav's discovery probes GET .well-known and expects iCloud's 400 — not a problem.
      if (!res.ok && !(where.startsWith('GET ') && where.includes('/.well-known/'))) {
        diag.problems.push(`${where} -> HTTP ${res.status}${res.statusText ? ` ${res.statusText}` : ''}`);
      }
      return res;
    } catch (err) {
      const reason = err.name === 'TimeoutError'
        ? `timed out after ${REQUEST_TIMEOUT_MS / 1000}s`
        : `network error ${(err.cause && err.cause.code) || err.name}: ${(err.cause && err.cause.message) || err.message}`;
      diag.problems.push(`${where} -> ${reason}`);
      throw err;
    }
  };
}

function describeFailure(stage, accountCfg, err, diag) {
  let msg = err.message;
  if (msg === 'cannot find homeUrl') msg = 'iCloud did not return a calendar-home-set for the account principal (tsdav: "cannot find homeUrl")';
  else if (msg === 'cannot find principalUrl') msg = 'iCloud did not return a principal URL for the account (tsdav: "cannot find principalUrl")';
  else if (msg === 'fetch failed') msg = 'request to iCloud failed before a response arrived (tsdav: "fetch failed")';
  const seen = diag && diag.problems.length ? `; server/network detail: ${diag.problems.slice(-3).join(' | ')}` : '';
  return `${stage} for ${accountLabel(accountCfg)} failed: ${msg}${seen}`;
}

function isAuthError(err) {
  return /^Invalid credentials/.test(err.message || '');
}

// Returns a logged-in client, reusing the cached one. Runs discovery (login)
// only when there's no cached session, retrying once on a transient failure.
async function getSession(accountCfg, stage) {
  const key = accountKey(accountCfg);
  const cached = sessions.get(key);
  if (cached) {
    cached.diag.problems = [];
    return cached;
  }
  let lastErr;
  let diag;
  for (let attempt = 1; attempt <= 2; attempt++) {
    diag = { problems: [] };
    const client = new DAVClient({
      serverUrl: 'https://caldav.icloud.com',
      credentials: {
        username: accountCfg.username,
        password: accountCfg.appSpecificPassword,
      },
      authMethod: 'Basic',
      defaultAccountType: 'caldav',
      fetch: makeDiagFetch(diag),
    });
    try {
      await client.login();
      const session = { client, diag };
      sessions.set(key, session);
      return session;
    } catch (err) {
      lastErr = err;
      if (isAuthError(err)) break; // a wrong app-specific password won't fix itself on retry
      if (attempt === 1) await sleep(RETRY_DELAY_MS);
    }
  }
  throw new Error(describeFailure(`${stage} (CalDAV discovery/login)`, accountCfg, lastErr, diag));
}

// Read-only operations: run fn(client) on the cached session; on failure drop
// the session (forcing fresh discovery) and retry the whole thing once.
async function withClient(accountCfg, stage, fn) {
  const key = accountKey(accountCfg);
  let lastErr;
  let diag;
  for (let attempt = 1; attempt <= 2; attempt++) {
    let session;
    try {
      session = await getSession(accountCfg, stage);
      diag = session.diag;
      return await fn(session.client);
    } catch (err) {
      sessions.delete(key);
      if (!session) throw err; // getSession already retried and described it
      lastErr = err;
      if (isAuthError(err)) break;
      if (attempt === 1) await sleep(RETRY_DELAY_MS);
    }
  }
  throw new Error(describeFailure(stage, accountCfg, lastErr, diag));
}

// Writes: never auto-retry the write itself (a retried create could
// duplicate an event if the first one actually landed). Login is still
// retried via getSession, and a failed write drops the cached session so the
// next call rediscovers.
async function withClientForWrite(accountCfg, stage, fn) {
  const session = await getSession(accountCfg, stage);
  try {
    return await fn(session.client);
  } catch (err) {
    if (err.code === 'conflict') throw err;
    sessions.delete(accountKey(accountCfg));
    throw Object.assign(new Error(describeFailure(stage, accountCfg, err, session.diag)), { code: err.code });
  }
}

// Each flattened occurrence carries its parent calendar object's `uid`/`url`/
// `etag`/`icsRaw` through from CalDAV, even though several occurrences of a
// recurring event all share the same four values — that's exactly what
// updateEvent/deleteEvent need to act on the object later, and editing any
// occurrence of a recurring event edits the whole series (there's no
// per-occurrence CalDAV object to target otherwise).
function expandEvents(icsText, rangeStart, rangeEnd, meta, objMeta) {
  const out = [];
  let comp;
  try {
    comp = new ICAL.Component(ICAL.parse(icsText));
  } catch (err) {
    return out; // malformed ICS from a single object shouldn't kill the whole sync
  }

  for (const vevent of comp.getAllSubcomponents('vevent')) {
    const event = new ICAL.Event(vevent);
    const title = event.summary || '(untitled)';
    const allDay = event.startDate && event.startDate.isDate;

    const pushOccurrence = (start, end) => {
      out.push({
        uid: event.uid,
        url: objMeta.url,
        etag: objMeta.etag,
        icsRaw: objMeta.icsRaw,
        recurring: event.isRecurring(),
        title,
        start: start.toJSDate().toISOString(),
        end: end ? end.toJSDate().toISOString() : null,
        allDay,
        location: event.location || null,
        calendar: meta.name,
        color: meta.color,
      });
    };

    if (event.isRecurring()) {
      const iterator = event.iterator();
      let next;
      let guard = 0;
      while ((next = iterator.next()) && guard < 500) {
        guard += 1;
        if (next.compare(rangeEnd) > 0) break;
        if (next.compare(rangeStart) >= 0) {
          const occurrence = event.getOccurrenceDetails(next);
          pushOccurrence(occurrence.startDate, occurrence.endDate);
        }
      }
    } else if (event.startDate && event.startDate.compare(rangeEnd) <= 0 &&
               (!event.endDate || event.endDate.compare(rangeStart) >= 0)) {
      pushOccurrence(event.startDate, event.endDate);
    }
  }
  return out;
}

function primaryAccount() {
  const cfg = config.get();
  const accounts = cfg.icloudCalendars || [];
  if (!accounts.length) throw new Error('no icloudCalendars configured');
  return accounts[0];
}

function selectCalendars(calendars, accountCfg) {
  const allowedNames = (accountCfg.calendarNames || []).map((n) => n.toLowerCase());
  return calendars.filter((c) => c.components && c.components.includes('VEVENT') &&
    (!allowedNames.length || allowedNames.includes((c.displayName || '').toLowerCase())));
}

// New events from the dashboard always go to ONE named calendar — config
// "writeCalendar" (falls back to the first name in "calendarNames") — never to
// "whichever calendar comes first". If it can't be found, the write fails
// loudly instead of landing on another calendar.
function writeCalendarName(accountCfg) { return String(accountCfg.writeCalendar || (accountCfg.calendarNames || [])[0] || '').trim(); }
async function findWritableCalendar(client, accountCfg) {
  const wanted = writeCalendarName(accountCfg).toLowerCase();
  if (!wanted) throw new Error('set "writeCalendar" (or "calendarNames") in config.json so new events know which calendar to use');
  const cals = (await client.fetchCalendars()).filter((c) => c.components && c.components.includes('VEVENT'));
  const cal = cals.find((c) => String(c.displayName || '').trim().toLowerCase() === wanted);
  if (!cal) throw new Error(`calendar "${writeCalendarName(accountCfg)}" not found for account ${accountCfg.name || accountCfg.username} — new events were not created`);
  return cal;
}

function setEventTimes(event, { start, end, allDay }) {
  if (start != null) {
    event.startDate = allDay ? ICAL.Time.fromDateString(start.slice(0, 10)) : ICAL.Time.fromJSDate(new Date(start), false);
  }
  if (end != null) {
    event.endDate = allDay ? ICAL.Time.fromDateString(end.slice(0, 10)) : ICAL.Time.fromJSDate(new Date(end), false);
  }
}

function conflictError() {
  return Object.assign(new Error('conflict'), { code: 'conflict' });
}

function badRequest(message) {
  return Object.assign(new Error(message), { code: 'bad_request' });
}

// The write endpoints take an event `url` from the browser and send the
// account's iCloud credentials to it — so only ever accept https URLs on
// Apple's own iCloud hosts, never an arbitrary address.
function assertIcloudObjectUrl(url) {
  let u;
  try { u = new URL(String(url)); } catch (e) { throw badRequest('event url is missing or invalid'); }
  if (u.protocol !== 'https:' || !(u.hostname === 'icloud.com' || u.hostname.endsWith('.icloud.com'))) {
    throw badRequest('event url must be an https iCloud CalDAV URL');
  }
}

function assertValidDate(value, name, required) {
  if (value == null) {
    if (required) throw badRequest(`${name} is required`);
    return;
  }
  if (typeof value !== 'string' || Number.isNaN(new Date(value).getTime())) throw badRequest(`${name} must be an ISO date string`);
}

async function createEvent({ title, start, end, allDay, location }) {
  if (typeof title !== 'string' || !title.trim()) throw badRequest('title is required');
  assertValidDate(start, 'start', true);
  assertValidDate(end, 'end', false);
  const accountCfg = primaryAccount();
  await withClientForWrite(accountCfg, 'create event', async (client) => {
  const cal = await findWritableCalendar(client, accountCfg);

  const uid = `${crypto.randomUUID()}@frame-dashboard`;
  const vcalendar = new ICAL.Component('vcalendar');
  vcalendar.updatePropertyWithValue('version', '2.0');
  vcalendar.updatePropertyWithValue('prodid', '-//frame-dashboard//EN');
  const vevent = new ICAL.Component('vevent');
  vcalendar.addSubcomponent(vevent);
  const event = new ICAL.Event(vevent);
  event.uid = uid;
  event.summary = title;
  setEventTimes(event, { start, end, allDay });
  if (location) event.location = location;
  vevent.updatePropertyWithValue('dtstamp', ICAL.Time.now());

  const res = await client.createCalendarObject({
    calendar: cal,
    iCalString: vcalendar.toString(),
    filename: `${crypto.randomUUID()}.ics`,
  });
  if (!res.ok) throw new Error(`create event failed: http ${res.status}`);
  });

  await refreshAfterWrite();
  return getCached();
}

async function updateEvent({ url, etag, icsRaw }, { title, start, end, allDay, location }) {
  assertIcloudObjectUrl(url);
  if (typeof icsRaw !== 'string' || !icsRaw.includes('BEGIN:VCALENDAR')) throw badRequest('icsRaw (the original event) is required');
  if (title != null && (typeof title !== 'string' || !title.trim())) throw badRequest('title must be a non-empty string');
  assertValidDate(start, 'start', false);
  assertValidDate(end, 'end', false);
  const accountCfg = primaryAccount();
  await withClientForWrite(accountCfg, 'update event', async (client) => {
  const comp = new ICAL.Component(ICAL.parse(icsRaw));
  const vevent = comp.getFirstSubcomponent('vevent');
  const event = new ICAL.Event(vevent);
  if (title != null) event.summary = title;
  if (location != null) event.location = location;
  setEventTimes(event, { start, end, allDay });
  vevent.updatePropertyWithValue('dtstamp', ICAL.Time.now());

  const res = await client.updateCalendarObject({
    calendarObject: { url, etag, data: comp.toString() },
  });
  if (res.status === 412) throw conflictError();
  if (!res.ok) throw new Error(`update event failed: http ${res.status}`);
  });

  await refreshAfterWrite();
  return getCached();
}

async function deleteEvent({ url, etag }) {
  assertIcloudObjectUrl(url);
  const accountCfg = primaryAccount();
  await withClientForWrite(accountCfg, 'delete event', async (client) => {
    const res = await client.deleteCalendarObject({ calendarObject: { url, etag } });
    if (res.status === 412) throw conflictError();
    if (!res.ok && res.status !== 404) throw new Error(`delete event failed: http ${res.status}`);
  });

  await refreshAfterWrite();
  return getCached();
}

async function fetchRange(client, accountCfg, rangeStart, rangeEnd) {
  const calendars = selectCalendars(await client.fetchCalendars(), accountCfg);
  const events = [];

  for (const cal of calendars) {
    const objects = await client.fetchCalendarObjects({
      calendar: cal,
      timeRange: {
        start: rangeStart.toJSDate().toISOString(),
        end: rangeEnd.toJSDate().toISOString(),
      },
    });
    const meta = { name: accountCfg.name || cal.displayName, color: accountCfg.color || '#5AC8FA' };
    for (const obj of objects) {
      if (!obj.data) continue;
      const objMeta = { url: obj.url, etag: obj.etag, icsRaw: obj.data };
      events.push(...expandEvents(obj.data, rangeStart, rangeEnd, meta, objMeta));
    }
  }
  return { events, calendars };
}

async function fetchOneAccount(client, accountCfg, accountIndex, rangeStart, rangeEnd) {
  const { events, calendars } = await fetchRange(client, accountCfg, rangeStart, rangeEnd);
  // Only remember ctags once every calendar's events were fetched, so a
  // half-finished refresh can't make the check believe it's up to date.
  trackedCalendars[accountIndex] = calendars;
  return events;
}

// Coalesce overlapping refreshes (scheduled + check-triggered + post-write)
// into one in-flight run instead of stacking parallel full syncs.
let refreshInFlight = null;
function refresh() {
  if (!refreshInFlight) {
    refreshInFlight = doRefresh().finally(() => { refreshInFlight = null; });
  }
  return refreshInFlight;
}

// After a write, a refresh that started before the write may not include it.
async function refreshAfterWrite() {
  markMonthsStale('write');
  if (refreshInFlight) await refreshInFlight;
  await refresh();
}

async function doRefresh() {
  const cfg = config.get();
  const accounts = cfg.icloudCalendars || [];
  const lookAheadDays = cfg.calendarLookAheadDays || 21;

  if (accounts.length === 0) {
    state = { events: [], updatedAt: new Date().toISOString(), error: 'no icloudCalendars configured' };
    return;
  }

  const rangeStart = ICAL.Time.now();
  rangeStart.adjust(-1, 0, 0, 0);
  const rangeEnd = ICAL.Time.now();
  rangeEnd.adjust(lookAheadDays, 0, 0, 0);

  const allEvents = [];
  const errors = [];

  for (let i = 0; i < accounts.length; i++) {
    const account = accounts[i];
    try {
      const events = await withClient(account, 'full refresh',
        (client) => fetchOneAccount(client, account, i, rangeStart, rangeEnd));
      lastGoodEvents[i] = events;
      allEvents.push(...events);
    } catch (err) {
      errors.push(err.message);
      console.error(`[calendar] ${err.message}`);
      // Keep showing this account's last good events rather than blanking
      // the agenda over a transient iCloud failure.
      if (lastGoodEvents[i]) allEvents.push(...lastGoodEvents[i]);
    }
  }

  allEvents.sort((a, b) => new Date(a.start) - new Date(b.start));

  const now = new Date().toISOString();
  state = {
    events: allEvents,
    updatedAt: now,
    lastSuccessAt: errors.length ? state.lastSuccessAt : now,
    error: errors.length ? errors.join('; ') : null,
  };
}

// config "eventColorRules": [{ "match": "birthday", "color": "#BF5AF2" }] — an event
// whose title contains `match` (case-insensitive) is shown in `color` instead of
// its calendar's color. Applied on the way out so it also covers cached months.
function applyColorRules(events) {
  const rules = (((config.get() || {}).eventColorRules) || [])
    .filter((r) => r && typeof r.match === 'string' && r.match.trim() && /^#[0-9a-fA-F]{6}$/.test(r.color || ''))
    .map((r) => ({ needle: r.match.trim().toLowerCase(), color: r.color }));
  if (!rules.length) return events;
  return (events || []).map((ev) => {
    const title = String(ev.title || '').toLowerCase();
    const rule = rules.find((r) => title.includes(r.needle));
    return rule && !ev.holiday ? { ...ev, color: rule.color } : ev;
  });
}

// US holidays are generated locally and merged in on the way out (never stored
// in `state` or the month cache), covering the same window the sync covers.
function getCached() {
  const lookAheadDays = (config.get() || {}).calendarLookAheadDays || 21;
  const from = new Date(); from.setHours(0, 0, 0, 0); from.setDate(from.getDate() - 1);
  const to = new Date(); to.setHours(0, 0, 0, 0); to.setDate(to.getDate() + lookAheadDays + 1);
  return { ...state, events: applyColorRules(holidays.mergeInto(state.events, from, to)) };
}

function noteCheckSuccess(accountCfg) {
  const key = accountKey(accountCfg);
  const h = checkHealth.get(key);
  if (h && h.failures) console.error(`[calendar] ctag check for ${accountLabel(accountCfg)} recovered after ${h.failures} consecutive failure(s)`);
  checkHealth.delete(key);
}

function noteCheckFailure(accountCfg, message) {
  const key = accountKey(accountCfg);
  const h = checkHealth.get(key) || { failures: 0, nextAt: 0 };
  h.failures += 1;
  const delay = Math.min(CHECK_BACKOFF_MAX_MS, CHECK_BACKOFF_BASE_MS * 2 ** (h.failures - 1));
  h.nextAt = Date.now() + delay;
  checkHealth.set(key, h);
  if (message) {
    console.error(`[calendar] ${message} (failure #${h.failures} in a row; next check in ${Math.round(delay / 1000)}s, full refresh still runs on its own schedule)`);
  }
}

// Cheap frequent poll: one depth-0 ctag PROPFIND per tracked calendar on the
// cached session (no discovery, no listing, no event bodies), falling through
// to the real `refresh()` only when something actually changed. On error it
// backs off exponentially (30s doubling to 10min) instead of hammering iCloud
// or forcing a full refresh; the scheduled full refresh remains the safety
// net against staleness.
let checkInFlight = false;
async function checkAndRefresh() {
  if (checkInFlight) return; // a slow check must not stack up behind the 15s interval
  checkInFlight = true;
  try {
    const cfg = config.get();
    const accounts = cfg.icloudCalendars || [];
    if (!accounts.length) return;

    let dirty = false;
    const untracked = [];
    for (let i = 0; i < accounts.length; i++) {
      const account = accounts[i];
      const h = checkHealth.get(accountKey(account));
      if (h && Date.now() < h.nextAt) continue; // backing off

      const tracked = trackedCalendars[i];
      if (!tracked || !tracked.length) {
        // No successful full refresh yet for this account: that's what we need.
        untracked.push(i);
        dirty = true;
        continue;
      }
      try {
        const changed = await withClient(account, 'ctag check', async (client) => {
          for (const cal of tracked) {
            const { isDirty } = await client.isCollectionDirty({ collection: cal });
            if (isDirty) return true;
          }
          return false;
        });
        noteCheckSuccess(account);
        if (changed) dirty = true;
      } catch (err) {
        noteCheckFailure(account, err.message);
      }
    }

    if (dirty) {
      markMonthsStale('calendar changed');
      await refresh();
    }

    // A refresh triggered for a never-synced account that still failed
    // (already logged by refresh) should also back off rather than retry
    // every 15s.
    for (const i of untracked) {
      if (!trackedCalendars[i] || !trackedCalendars[i].length) noteCheckFailure(accounts[i], null);
      else noteCheckSuccess(accounts[i]);
    }
  } finally {
    checkInFlight = false;
  }
}


// ---------------------------------------------------------------------------
// Months on demand (the fullscreen month grid).
//
// The background sync above stays small (yesterday + calendarLookAheadDays),
// which is all Up Next needs. The month grid instead asks for one month at a
// time: GET /api/calendar/month?ym=2027-01. Each month is fetched from iCloud
// over the same cached session (timeouts, one retry with rediscovery), with
// recurring events expanded inside the month, and cached in memory and on
// disk. A cached month is served as-is while fresh; it is refetched after
// MONTH_TTL_MS, after any write, or when the ctag check sees the calendar
// change. If iCloud fails, the last good copy is served with `error` and
// `stale: true`. Month fetches run one at a time (and one per month), so
// paging quickly through the grid can't pile requests onto iCloud.
// ---------------------------------------------------------------------------
const fs = require('fs');
const path = require('path');

const MONTH_TTL_MS = 30 * 60 * 1000;
const MONTHS_BACK = 12;
const MONTHS_AHEAD = 24;
const MONTH_CACHE_FILE = process.env.FRAME_CALENDAR_MONTH_CACHE ||
  path.join(__dirname, '..', 'cache', 'calendar-months.json');
const MAX_CACHED_MONTHS = 48;

const monthCache = new Map(); // 'YYYY-MM' -> { events, fetchedAt, lastSuccessAt, error, stale, invalidated }
const monthInFlight = new Map();
let monthQueue = Promise.resolve();

function loadMonthCache() {
  try {
    const raw = JSON.parse(fs.readFileSync(MONTH_CACHE_FILE, 'utf8'));
    for (const [ym, entry] of Object.entries(raw || {})) {
      if (/^\d{4}-\d\d$/.test(ym) && entry && Array.isArray(entry.events)) {
        // Loaded from disk: usable as a fallback, but refetch on first use.
        monthCache.set(ym, { ...entry, invalidated: true, fromDisk: true });
      }
    }
  } catch (e) {
    if (e.code !== 'ENOENT') console.error(`[calendar] ignoring unreadable month cache ${MONTH_CACHE_FILE}: ${e.message}`);
  }
}
loadMonthCache();

function saveMonthCache() {
  try {
    while (monthCache.size > MAX_CACHED_MONTHS) monthCache.delete(monthCache.keys().next().value);
    const obj = {};
    for (const [ym, e] of monthCache) obj[ym] = { events: e.events, fetchedAt: e.fetchedAt, lastSuccessAt: e.lastSuccessAt };
    fs.mkdirSync(path.dirname(MONTH_CACHE_FILE), { recursive: true });
    const tmp = `${MONTH_CACHE_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(obj));
    fs.renameSync(tmp, MONTH_CACHE_FILE);
  } catch (e) {
    console.error(`[calendar] could not save month cache: ${e.message}`);
  }
}

function markMonthsStale(reason) {
  if (!monthCache.size) return;
  for (const entry of monthCache.values()) entry.invalidated = true;
  if (reason) console.log(`[calendar] cached months marked for refetch (${reason})`);
}

function parseYm(ym) {
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(String(ym || ''));
  if (!m) throw badRequest('ym must look like 2027-01');
  const year = Number(m[1]);
  const month = Number(m[2]); // 1-12
  const now = new Date();
  const offset = (year - now.getFullYear()) * 12 + (month - 1 - now.getMonth());
  if (offset < -MONTHS_BACK || offset > MONTHS_AHEAD) {
    throw badRequest(`ym must be within ${MONTHS_BACK} months back and ${MONTHS_AHEAD} months ahead`);
  }
  return { year, month };
}

// Local-time month bounds (the Mac and the iPad share a time zone). iCloud is
// asked for a day either side, so all-day and floating-time events at the
// month's edges are never lost to time-zone arithmetic; the result is then
// trimmed to events that actually overlap the local month.
function monthRange(year, month) {
  const startJs = new Date(year, month - 1, 1);
  const endJs = new Date(year, month, 1);
  const start = ICAL.Time.fromJSDate(new Date(startJs.getTime() - 86400000), true);
  const end = ICAL.Time.fromJSDate(new Date(endJs.getTime() + 86400000), true);
  return { start, end, startJs, endJs };
}

async function fetchMonthFromIcloud(ym) {
  const { year, month } = parseYm(ym);
  const { start, end, startJs, endJs } = monthRange(year, month);
  const accounts = config.get().icloudCalendars || [];
  if (!accounts.length) throw new Error('no icloudCalendars configured');
  const all = [];
  for (const account of accounts) {
    const { events } = await withClient(account, `month ${ym}`, (client) => fetchRange(client, account, start, end));
    all.push(...events);
  }
  const inMonth = all.filter((ev) => {
    const s0 = new Date(ev.start);
    const e0 = ev.end ? new Date(ev.end) : s0;
    return s0 < endJs && (e0 > startJs || s0 >= startJs);
  });
  inMonth.sort((a, b) => new Date(a.start) - new Date(b.start));
  return inMonth;
}

function loadMonth(ym) {
  if (monthInFlight.has(ym)) return monthInFlight.get(ym);
  const run = monthQueue.then(async () => {
    const prev = monthCache.get(ym);
    const now = new Date().toISOString();
    try {
      const events = await fetchMonthFromIcloud(ym);
      monthCache.delete(ym); // re-insert as most recent
      monthCache.set(ym, { events, fetchedAt: now, lastSuccessAt: now, error: null, stale: false, invalidated: false });
      saveMonthCache();
    } catch (err) {
      if (err.code === 'bad_request') throw err;
      const message = `month ${ym}: ${err.message}`;
      console.error(`[calendar] ${message}${prev ? ` (serving cached copy from ${prev.lastSuccessAt})` : ''}`);
      monthCache.set(ym, {
        events: prev ? prev.events : [],
        fetchedAt: now,
        lastSuccessAt: prev ? prev.lastSuccessAt : null,
        error: `${message} (at ${now})`,
        stale: true,
        invalidated: true,
      });
    }
    return monthCache.get(ym);
  });
  monthQueue = run.catch(() => {});
  const tracked = run.finally(() => monthInFlight.delete(ym));
  monthInFlight.set(ym, tracked);
  return tracked;
}

function monthIsFresh(entry) {
  if (!entry || entry.invalidated || entry.stale || !entry.lastSuccessAt) return false;
  return Date.now() - new Date(entry.fetchedAt).getTime() < MONTH_TTL_MS;
}

// opts.force: refetch even if fresh. opts.prefetch: also warm the next month.
async function getMonth(ym, opts = {}) {
  parseYm(ym);
  let entry = monthCache.get(ym);
  if (!opts.force && entry && entry.fromDisk && entry.lastSuccessAt) {
    // Saved before a restart: show it at once, refresh from iCloud behind it.
    entry.fromDisk = false;
    loadMonth(ym).catch(() => {});
  } else if (opts.force || !monthIsFresh(entry)) {
    entry = await loadMonth(ym);
  }
  const { startJs, endJs } = monthRange(parseYm(ym).year, parseYm(ym).month);
  return {
    ym,
    events: applyColorRules(holidays.mergeInto(entry.events, startJs, endJs)),
    fetchedAt: entry.fetchedAt,
    lastSuccessAt: entry.lastSuccessAt,
    error: entry.error || null,
    stale: !!entry.stale,
  };
}

function prefetchMonth(ym) {
  try { parseYm(ym); } catch (e) { return; }
  if (monthIsFresh(monthCache.get(ym))) return;
  loadMonth(ym).catch(() => {});
}

function monthStatus() {
  return { cachedMonths: [...monthCache.keys()].sort(), staleMonths: [...monthCache].filter(([, e]) => e.stale).map(([k]) => k) };
}

module.exports = { refresh, checkAndRefresh, getCached, createEvent, updateEvent, deleteEvent, getMonth, prefetchMonth, monthStatus };
