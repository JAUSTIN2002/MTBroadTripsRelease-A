// "Choose when": date chip + calendar, time chip + wheel and time-zone menu.
// Matches Figma frames "Ride date picker · Make states" and
// "Ride time selector · Make states".
import { useState } from 'react';
import Wheel from './Wheel.jsx';
import { MONTHS, TIME_ZONES, fmtChipDate, fmtChipTime, today } from '../time.js';

const Chevron = ({ dir }) => (
  <svg viewBox="0 0 9 15" aria-hidden="true"><path d={dir === 'l' ? 'M8 1 2 7.5 8 14' : 'M1 1l6 6.5L1 14'} fill="none" stroke="currentColor" strokeWidth="2" /></svg>
);

// The date and time toggles (Figma "toggle month" / "toggle time"), placed as
// in "State=December · Browsing": top right of the panel, side by side, fixed
// widths. The same placement is used when the time wheels are showing.
export function WhenChips({ value, mode, setMode }) {
  return (
    <div className="chips">
      <button className={`chip ${mode === 'date' ? 'on' : ''}`} onClick={() => setMode('date')} aria-pressed={mode === 'date'}>
        {fmtChipDate(value.y, value.m, value.d)}
      </button>
      <button className={`chip ${mode === 'time' ? 'on' : ''}`} onClick={() => setMode('time')} aria-pressed={mode === 'time'}>
        {fmtChipTime(value.h, value.min, value.ampm)}
      </button>
    </div>
  );
}

// "Ride date picker / Calendar": fixed height, shows the calendar or the
// time wheels depending on which toggle is on.
export default function WhenPicker({ value, onChange, mode, setMode }) {
  return (
    <div className="when">
      <WhenChips value={value} mode={mode} setMode={setMode} />
      <hr className="calrule" />
      {mode === 'date' ? <Calendar value={value} onChange={onChange} /> : <TimeWheel value={value} onChange={onChange} />}
    </div>
  );
}

function Calendar({ value, onChange }) {
  const t = today();
  const [view, setView] = useState({ y: value.y, m: value.m });
  const first = new Date(view.y, view.m, 1).getDay();
  const days = new Date(view.y, view.m + 1, 0).getDate();
  const isPast = (d) => new Date(view.y, view.m, d) < new Date(t.y, t.m, t.d);
  const move = (n) => setView((v) => { const d = new Date(v.y, v.m + n, 1); return { y: d.getFullYear(), m: d.getMonth() }; });
  const atStart = view.y === t.y && view.m === t.m;
  const atEnd = (view.y - t.y) * 12 + view.m - t.m >= 12; // up to a year ahead
  return (
    <div className="anim-fade" key={`${view.y}-${view.m}`}>
      <div className="calhead">
        <b>{MONTHS[view.m]} {view.y}</b>
        <div className="arrows">
          <button onClick={() => move(-1)} disabled={atStart} aria-label="Previous month"><Chevron dir="l" /></button>
          <button onClick={() => move(1)} disabled={atEnd} aria-label="Next month"><Chevron dir="r" /></button>
        </div>
      </div>
      <div className="grid" role="grid">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => <div key={d} className="dow">{d}</div>)}
        {Array.from({ length: first }, (_, i) => <span key={`b${i}`} />)}
        {Array.from({ length: days }, (_, i) => {
          const d = i + 1;
          const sel = value.y === view.y && value.m === view.m && value.d === d;
          const tod = t.y === view.y && t.m === view.m && t.d === d;
          return (
            <button key={d} className={`day ${sel ? 'sel' : ''} ${tod && !sel ? 'today' : ''}`} disabled={isPast(d)}
              aria-pressed={sel} aria-label={`${MONTHS[view.m]} ${d}${tod ? ', today' : ''}`}
              onClick={() => onChange((v) => ({ ...v, y: view.y, m: view.m, d }))}>
              <span>{d}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const HOURS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const MINS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];
const flips = (from, to) => (from === 11 && to === 12) || (from === 12 && to === 11);

function TimeWheel({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const tz = TIME_ZONES.find((z) => z.name === value.tz) || TIME_ZONES[0];
  return (
    <div className="anim-fade">
      <div className="wheelwrap">
        {/* Passing 11 <-> 12 flips AM/PM: noon starts PM, midnight starts AM. */}
        <Wheel label="Hour" items={HOURS} value={value.h}
          onStep={(from, h) => onChange((v) => ({ ...v, h, ampm: flips(from, h) ? (v.ampm === 'AM' ? 'PM' : 'AM') : v.ampm }))} />
        <Wheel label="Minutes" items={MINS} value={value.min} fmt={(m) => String(m).padStart(2, '0')}
          onStep={(_, min) => onChange((v) => ({ ...v, min }))} />
        <Wheel label="AM or PM" items={['AM', 'PM']} value={value.ampm} loop={false}
          onStep={(_, ampm) => onChange((v) => ({ ...v, ampm }))} />
      </div>
      <div className="tzrow">
        <span>Time Zone</span>
        <button className={`tzbtn ${open ? 'on' : ''}`} onClick={() => setOpen(!open)} aria-expanded={open} aria-haspopup="listbox">
          {tz.label}<svg viewBox="0 0 10 6" aria-hidden="true"><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>
        </button>
        {open && (
          <div className="tzmenu" role="listbox" aria-label="Time zone">
            {TIME_ZONES.map((z) => (
              <button key={z.name} role="option" aria-selected={z.name === tz.name} className={z.name === tz.name ? 'on' : ''}
                onClick={() => { onChange((v) => ({ ...v, tz: z.name })); setOpen(false); }}>
                {z.label}{z.name === tz.name && <span aria-hidden="true">✓</span>}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
