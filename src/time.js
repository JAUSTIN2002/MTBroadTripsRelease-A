// Date and time helpers. Rides are stored as one exact moment plus the
// time zone they were set in, and always shown in that time zone.

export const TIME_ZONES = [
  { name: 'America/New_York', label: 'New York', short: 'ET' },
  { name: 'America/Chicago', label: 'Chicago', short: 'CT' },
  { name: 'America/Denver', label: 'Denver', short: 'MT' },
  { name: 'America/Phoenix', label: 'Phoenix', short: 'MST' },
  { name: 'America/Los_Angeles', label: 'Los Angeles', short: 'PT' },
  { name: 'America/Anchorage', label: 'Anchorage', short: 'AKT' },
];
export const tzShort = (name) => TIME_ZONES.find((z) => z.name === name)?.short || 'ET';

// Parts of a moment as seen on a wall clock in `tz`.
export function partsIn(date, tz) {
  const f = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, year: 'numeric', month: 'short', day: 'numeric', weekday: 'short',
    hour: 'numeric', minute: '2-digit', hour12: true,
  });
  const p = Object.fromEntries(f.formatToParts(date).map((x) => [x.type, x.value]));
  return {
    year: +p.year, monthShort: p.month, day: +p.day, weekday: p.weekday,
    time: `${p.hour}:${p.minute} ${p.dayPeriod}`, hour12: +p.hour, minute: +p.minute, ampm: p.dayPeriod,
  };
}

// Calendar date (y, m 0-11, d) of a moment in `tz`.
export function ymdIn(date, tz) {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' });
  const [y, m, d] = f.format(date).split('-').map(Number);
  return { y, m: m - 1, d };
}

// The exact moment of a wall-clock time in `tz`.
export function zonedToDate(y, m, d, hour24, minute, tz) {
  const want = Date.UTC(y, m, d, hour24, minute);
  let guess = want;
  for (let i = 0; i < 3; i++) {
    const f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric',
    });
    const p = Object.fromEntries(f.formatToParts(new Date(guess)).map((x) => [x.type, x.value]));
    const seen = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute);
    guess += want - seen;
  }
  return new Date(guess);
}

export const to24 = (h12, ampm) => (h12 % 12) + (ampm === 'PM' ? 12 : 0);
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const fmtChipDate = (y, m, d) => `${MONTHS[m].slice(0, 3)} ${d}, ${y}`;
export const fmtChipTime = (h, min, ampm) => `${h}:${String(min).padStart(2, '0')}${ampm}`;

// The device's local "today" (not UTC).
export function today() {
  const n = new Date();
  return { y: n.getFullYear(), m: n.getMonth(), d: n.getDate() };
}
