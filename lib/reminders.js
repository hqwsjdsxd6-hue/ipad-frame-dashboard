const { execFile } = require('child_process');
const path = require('path');
const config = require('./config');
const { withRetry, singleFlight } = require('./net');

// Talks to Reminders.app's data via a small compiled Swift helper
// (bin/reminders_helper.swift, built to bin/reminders_helper) using
// EventKit — the same real, indexed framework Reminders.app itself uses
// internally. This replaced two earlier approaches, in order:
//   1. Reverse-engineered CloudKit web API (cookie/2FA session) — worked,
//      but the session silently expired every few hours, needing a fresh
//      manual browser login each time.
//   2. AppleScript/JXA automation of Reminders.app (`osascript -l
//      JavaScript`) — no session to expire (this Mac stays signed into
//      iCloud), but its `whose()` queries do a generic, unindexed, per-
//      property scan that proved unreliable at a realistic data
//      volume (hundreds of reminders across dozens of lists): confirmed directly
//      that calls could hang or time out unpredictably even right after
//      force-relaunching both Reminders.app and its `remindd` sync daemon.
// EventKit's `fetchReminders(matching:)` against a calendar-scoped
// predicate is a real indexed database query, not a linear scan — measured
// at ~0.3-0.7s consistently (5/5 clean runs) against the exact same data
// that made the AppleScript path take 37s-to-indefinite-hang.

let state = { reminders: [], updatedAt: null, lastSuccessAt: null, error: null, warnings: [] };

const FALLBACK_COLOR = '#5AC8FA';
const HELPER_PATH = path.join(__dirname, '..', 'bin', 'reminders_helper');

function colorForList(listName) {
  const cfg = config.get();
  const map = (cfg.icloudReminders && cfg.icloudReminders.listColors) || {};
  return map[listName] || FALLBACK_COLOR;
}

// A fresh EventKit request from this LaunchAgent context has measurably
// more startup overhead than an interactive invocation (observed ~7-8s vs
// ~0.7s) — still bounded and nothing like the AppleScript path's
// indefinite hangs, but 15s cut it close on a slower cycle. Generous
// headroom here costs nothing on the fast path.
// EventKit itself prints NSLog noise to stderr (e.g. "… reminders_helper[123:456]
// XXX: countOfStores: 1 …"); drop those lines so errors/warnings stay readable.
function cleanStderr(stderr) {
  return String(stderr || '').split('\n')
    .filter((l) => l.trim() && !/^\d{4}-\d\d-\d\d [\d:.]+ reminders_helper\[/.test(l))
    .join('\n').trim();
}

function runHelperFull(args, timeoutMs = 30000) {
  return new Promise((resolve, reject) => {
    execFile(HELPER_PATH, args, { timeout: timeoutMs, maxBuffer: 10 * 1024 * 1024 }, (err, stdout, stderr) => {
      const cleaned = cleanStderr(stderr);
      if (err) {
        const timedOut = err.killed || err.signal;
        const message = timedOut
          ? `reminders_helper timed out after ${timeoutMs}ms`
          : (cleaned.split('\n').filter((l) => !l.startsWith('warning: ')).join('; ') || err.message || 'reminders_helper failed');
        const e = new Error(message);
        if (/no configured reminders list found/.test(message)) e.noRetry = true; // config problem, not transient
        reject(e);
        return;
      }
      resolve({ stdout, stderr: cleaned });
    });
  });
}

function runHelper(args, timeoutMs) {
  return runHelperFull(args, timeoutMs).then((r) => r.stdout);
}

// The helper reports configured lists it can't find (e.g. renamed in
// Reminders.app) as "warning: list not found: <name>" lines on stderr.
function missingListsFrom(stderr) {
  return [...String(stderr).matchAll(/^warning: list not found: (.+)$/gm)].map((m) => m[1].trim());
}
let lastMissingKey = '';

// Bumped by every local write. A list refresh that started before a write
// may return data that doesn't include it yet; such a result is dropped
// rather than briefly "undoing" the write on screen.
let writeGeneration = 0;

function explainHelperError(message) {
  if (/access not granted/i.test(message)) {
    return `${message} — macOS has not given the dashboard Reminders access (System Preferences → Security & Privacy → Privacy → Reminders)`;
  }
  return message;
}

function parseHelperList(out) {
  let items;
  try {
    items = JSON.parse(out);
  } catch (e) {
    throw new Error(`reminders_helper returned malformed JSON (${String(out).slice(0, 80)})`);
  }
  if (!Array.isArray(items)) throw new Error('reminders_helper returned a non-array result');
  return items.filter((it) => it && typeof it.recordName === 'string' && typeof it.listName === 'string');
}

async function doRefresh() {
  const cfg = config.get();
  const listNames = [...((cfg.icloudReminders && cfg.icloudReminders.listNames) || [])];

  if (!listNames.length) {
    state = { ...state, reminders: [], updatedAt: new Date().toISOString(), error: 'no icloudReminders.listNames configured' };
    return;
  }

  const generationAtStart = writeGeneration;
  try {
    // Read-only, so one retry on a transient failure/timeout is safe.
    const { stdout, stderr } = await withRetry(() => runHelperFull(['list', ...listNames]), { attempts: 2, baseDelayMs: 3000 });
    const items = parseHelperList(stdout);
    const missing = missingListsFrom(stderr);
    const warnings = missing.map((name) => `Reminders list "${name}" not found — renamed or deleted in Reminders? Update icloudReminders.listNames in config.json`);
    // Log when the set of missing lists changes, not every 2 minutes.
    const missingKey = missing.join('\n');
    if (missingKey !== lastMissingKey) {
      if (missing.length) for (const w of warnings) console.error(`[reminders] warning: ${w}`);
      else if (lastMissingKey) console.error('[reminders] all configured lists found again');
      lastMissingKey = missingKey;
    }
    if (writeGeneration !== generationAtStart) return; // a write landed mid-refresh; next cycle picks it up
    // Lists appear in config order (icloudReminders.listNames — Groceries
    // first), so grocery items always lead the card; order within a list is
    // kept as Reminders returns it.
    const rank = (name) => { const i = listNames.indexOf(name); return i === -1 ? listNames.length : i; };
    const reminders = items
      .map((item, idx) => ({ item, idx }))
      .sort((a, b) => rank(a.item.listName) - rank(b.item.listName) || a.idx - b.idx)
      .map(({ item }) => ({ ...item, completed: false, color: colorForList(item.listName) }));
    const now = new Date().toISOString();
    state = { reminders, updatedAt: now, lastSuccessAt: now, error: null, warnings };
  } catch (err) {
    const message = `reminders refresh failed: ${explainHelperError(err.message)}`;
    // Keep the last good list; the error + lastSuccessAt mark it stale.
    state = { ...state, error: message, updatedAt: new Date().toISOString() };
    console.error(`[reminders] ${message} (keeping ${state.reminders.length} last-known reminders)`);
  }
}

const refresh = singleFlight(doRefresh);

function validTitle(title) {
  return typeof title === 'string' && title.trim().length > 0 && title.length <= 1000;
}

function badRequest(message) {
  return Object.assign(new Error(message), { code: 'bad_request' });
}

async function createReminder({ title, listName }) {
  const cfg = config.get();
  const allowed = (cfg.icloudReminders && cfg.icloudReminders.listNames) || [];
  const targetListName = listName || allowed[0];
  if (!validTitle(title)) throw badRequest('title is required');
  if (!allowed.includes(targetListName)) throw badRequest(`unknown reminders list: ${targetListName}`);
  writeGeneration += 1;

  const out = await runWrite(['create', targetListName, title]);
  let recordName;
  try {
    ({ recordName } = JSON.parse(out));
  } catch (e) {
    throw new Error('reminders_helper create returned malformed JSON');
  }

  const newItem = {
    recordName,
    title,
    completed: false,
    listName: targetListName,
    color: colorForList(targetListName),
    due: null,
    allDay: false,
  };
  state = { ...state, reminders: [...state.reminders, newItem], updatedAt: new Date().toISOString() };
  return getCached();
}

function validRecordName(recordName) {
  return typeof recordName === 'string' && recordName.length > 0 && recordName.length < 256;
}

// The helper exits non-zero with "reminder not found: …" for a stale id.
async function runWrite(args) {
  try {
    return await runHelper(args);
  } catch (err) {
    if (/not found/i.test(err.message)) throw Object.assign(new Error(err.message), { code: 'not_found' });
    throw new Error(explainHelperError(err.message));
  }
}

async function updateReminder({ recordName }, { title, completed }) {
  if (!validRecordName(recordName)) throw badRequest('recordName is required');
  if (title != null && !validTitle(title)) throw badRequest('title must be a non-empty string');
  if (completed != null && typeof completed !== 'boolean') throw badRequest('completed must be true or false');
  const args = ['update', recordName];
  if (title != null) args.push('--title', title);
  if (completed != null) args.push('--completed', completed ? 'true' : 'false');
  writeGeneration += 1;
  if (args.length > 2) await runWrite(args);

  // A completed reminder never actually appears in `state.reminders` at all
  // (refresh() only ever lists incomplete items) — so marking one complete
  // means dropping it from the array, not flagging it, to match that shape.
  let reminders;
  if (completed === true) {
    reminders = state.reminders.filter((r) => r.recordName !== recordName);
  } else {
    reminders = state.reminders.map((r) => (r.recordName === recordName ? { ...r, ...(title != null ? { title } : {}) } : r));
  }
  state = { ...state, reminders, updatedAt: new Date().toISOString() };
  return getCached();
}

async function deleteReminder({ recordName }) {
  if (!validRecordName(recordName)) throw badRequest('recordName is required');
  writeGeneration += 1;
  await runWrite(['delete', recordName]);
  state = { ...state, reminders: state.reminders.filter((r) => r.recordName !== recordName), updatedAt: new Date().toISOString() };
  return getCached();
}

// The lists shown in the Groceries card and its fullscreen view (config
// order, with colors) ride along with the cached data so the fullscreen view
// can show each one — even when empty — with its own add field.
// icloudReminders.cardLists picks which lists appear there (e.g. just
// Groceries); every list in listNames is still fetched, so dated reminders
// from the others still show in Up Next.
function configuredLists() {
  const cfg = config.get();
  const r = cfg.icloudReminders || {};
  const names = Array.isArray(r.cardLists) ? r.cardLists : (r.listNames || []);
  return names.map((name) => ({ name, color: colorForList(name) }));
}

// icloudReminders.fullViewLists: extra lists shown ONLY in the full-page
// Reminders view (after the card lists), not in the card itself. They must
// also be in listNames so they're fetched and writable.
function fullViewLists() {
  const r = config.get().icloudReminders || {};
  const cardNames = new Set(configuredLists().map((l) => l.name));
  return (Array.isArray(r.fullViewLists) ? r.fullViewLists : [])
    .filter((name) => !cardNames.has(name))
    .map((name) => ({ name, color: colorForList(name) }));
}

function getCached() {
  return { ...state, lists: configuredLists(), fullViewLists: fullViewLists() };
}

module.exports = { refresh, getCached, createReminder, updateReminder, deleteReminder };
