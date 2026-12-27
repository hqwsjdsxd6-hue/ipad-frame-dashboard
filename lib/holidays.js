// US holidays, computed locally (no network, no iCloud subscription), merged
// into the calendar's events so they show in Up Next and the month/week/day
// views in their own color. Dates are the actual calendar dates — a federal
// holiday on a weekend is shown on that day, not on the Friday/Monday it is
// "observed".
//
// config.json (all optional):
//   "usHolidays": { "enabled": true, "color": "#FF453A", "observances": true }
// observances=false limits it to the 11 federal holidays.

const config = require('./config');

const DEFAULT_COLOR = '#FF453A';
const CALENDAR_NAME = 'US Holidays';

// nth (1-based) given weekday (0=Sun…6=Sat) of a month (0-based)
function nthWeekday(year, month, weekday, n) {
  const first = new Date(year, month, 1).getDay();
  return 1 + ((weekday - first + 7) % 7) + (n - 1) * 7;
}
function lastWeekday(year, month, weekday) {
  const last = new Date(year, month + 1, 0);
  return last.getDate() - ((last.getDay() - weekday + 7) % 7);
}
// Gregorian Easter (anonymous algorithm)
function easter(year) {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31) - 1;
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return [month, day];
}

function holidaysOfYear(year, observances) {
  const list = [
    ["New Year's Day", 0, 1],
    ['Martin Luther King Jr. Day', 0, nthWeekday(year, 0, 1, 3)],
    ["Presidents' Day", 1, nthWeekday(year, 1, 1, 3)],
    ['Memorial Day', 4, lastWeekday(year, 4, 1)],
    ['Juneteenth', 5, 19],
    ['Independence Day', 6, 4],
    ['Labor Day', 8, nthWeekday(year, 8, 1, 1)],
    ['Columbus Day', 9, nthWeekday(year, 9, 1, 2)],
    ['Veterans Day', 10, 11],
    ['Thanksgiving', 10, nthWeekday(year, 10, 4, 4)],
    ['Christmas Day', 11, 25],
  ];
  if (observances) {
    const [em, ed] = easter(year);
    list.push(
      ["Valentine's Day", 1, 14],
      ["St. Patrick's Day", 2, 17],
      ['Easter', em, ed],
      ["Mother's Day", 4, nthWeekday(year, 4, 0, 2)],
      ["Father's Day", 5, nthWeekday(year, 5, 0, 3)],
      ['Halloween', 9, 31],
      ['Christmas Eve', 11, 24],
      ["New Year's Eve", 11, 31],
    );
  }
  return list.map(([title, month, day]) => ({ title, month, day }));
}

function settings() {
  const c = (config.get() || {}).usHolidays || {};
  const color = /^#[0-9a-fA-F]{6}$/.test(c.color || '') ? c.color : DEFAULT_COLOR; // chips use "<color>55"
  return { enabled: c.enabled !== false, color, observances: c.observances !== false };
}

// Holiday events overlapping [from, to) — same shape as calendar events, but
// with no url/etag (they can't be edited or deleted) and holiday: true.
function eventsBetween(from, to) {
  const s = settings();
  if (!s.enabled) return [];
  const out = [];
  for (let year = from.getFullYear(); year <= to.getFullYear(); year++) {
    for (const h of holidaysOfYear(year, s.observances)) {
      const start = new Date(year, h.month, h.day);
      const end = new Date(year, h.month, h.day + 1);
      if (end <= from || start >= to) continue;
      out.push({
        uid: `us-holiday-${year}-${String(h.month + 1).padStart(2, '0')}-${String(h.day).padStart(2, '0')}`,
        recurring: false,
        title: h.title,
        start: start.toISOString(),
        end: end.toISOString(),
        allDay: true,
        location: null,
        calendar: CALENDAR_NAME,
        color: s.color,
        holiday: true,
      });
    }
  }
  return out;
}

// events + holidays, skipping a holiday if the calendar already has an
// all-day event with the same title on that day. Sorted by start.
function mergeInto(events, from, to) {
  const have = new Set((events || []).filter((e) => e.allDay).map((e) => `${String(e.title).trim().toLowerCase()}|${new Date(e.start).toDateString()}`));
  const extra = eventsBetween(from, to).filter((h) => !have.has(`${h.title.toLowerCase()}|${new Date(h.start).toDateString()}`));
  if (!extra.length) return events || [];
  return [...(events || []), ...extra].sort((a, b) => new Date(a.start) - new Date(b.start));
}

module.exports = { eventsBetween, mergeInto, holidaysOfYear };
