// Building blocks matching the Figma components page.
import { useEffect, useState } from 'react';
import { ICONS } from '../icons.js';
import { partsIn, tzShort } from '../time.js';

export function Icon({ name, className = '' }) {
  return <span className={`icon ${className}`} dangerouslySetInnerHTML={{ __html: ICONS[name] || '' }} />;
}

// Riders get a "random" look that stays the same on every phone: tile colour
// (riderGraphicStyle 1-4) and animal (icon_user 1-7). Animals are dealt out
// in a shuffled order so no two of the first seven riders share one.
const FACE_ORDER = [2, 5, 1, 7, 3, 6, 4];
let order = [];
export const setRiderOrder = (codes) => { order = [...codes].sort(); };
export function riderLook(code = '') {
  let i = order.indexOf(code);
  if (i < 0) { i = 0; for (const c of code) i = (i * 31 + c.charCodeAt(0)) >>> 0; }
  return { style: 1 + ((i * 3 + 1) % 4), face: FACE_ORDER[i % 7] };
}
// A ride's name: its three picked words, or the trail's name for preset rides.
export const rideTitle = (ride, trail) => ride?.rideName || trail?.TrailName || 'Ride';
export const riderName = (r) => (r ? `${r['First name']} ${r['Last name'] || ''}`.trim() : 'Someone');

export function Face({ code, className = 'face' }) {
  return <Icon name={`u${riderLook(code).face}`} className={className} />;
}

// Figma "topNavBar": sticks to the top of the screen, with its shadow.
export function TopBar({ back, onBack, title, right, aside }) {
  return (
    <div className="topbar">
      <div className="row">
        {onBack ? (
          <button className="back" onClick={onBack} aria-label={back ? `Back to ${back}` : 'Back'}>
            <Icon name="back" />{back}
          </button>
        ) : <span />}
        {right}
      </div>
      <hr />
      {title && <div className="titlerow"><h1>{title}</h1>{aside}</div>}
    </div>
  );
}

const TABS = [['home', 'Home'], ['map', 'Trails'], ['rides', 'Rides'], ['coin', 'Coins'], ['profile', 'Profile']];
export function BottomNav({ onOther }) {
  return (
    <nav className="nav" aria-label="Main">
      {TABS.map(([icon, label]) => (
        <button key={label} className={label === 'Rides' ? 'on' : ''} aria-current={label === 'Rides' ? 'page' : undefined}
          onClick={() => label !== 'Rides' && onOther(label)}>
          <Icon name={icon} />{label}
        </button>
      ))}
    </nav>
  );
}

export function whenOf(ride) {
  if (ride.start) {
    const p = partsIn(ride.start, ride.timeZoneName);
    return { ...p, tz: tzShort(ride.timeZoneName) };
  }
  return { monthShort: ride.month, day: ride.dayOfMonth ?? '–', weekday: ride.dayOfWeek, time: ride.time, tz: ride.timeZone };
}

export function CalendarBadge({ ride, large }) {
  const w = whenOf(ride);
  return (
    <div className={`cal ${large ? 'lrg' : ''}`} aria-label={`${w.weekday} ${w.monthShort} ${w.day}, ${w.time} ${w.tz}`}>
      <div className="m">{w.monthShort}</div>
      <div className="d">{w.day}</div>
      <div className="s">{w.weekday}<br />{w.time?.toLowerCase()}<br />{w.tz}</div>
    </div>
  );
}

export function TrailFacts({ trail, large }) {
  return (
    <div className={`facts ${large ? 'large' : ''}`}>
      <div className="r">
        <span className="rating">{trail?.Difficulty || 'Moderate'}</span>
        <span>{trail?.RideDistance}</span><span>{trail?.RideDuration}</span>
      </div>
      <div className="r small"><span>{trail?.RideTrailName}</span><span>{trail?.RideLocation}</span></div>
    </div>
  );
}

const ridersText = (n) => `${n} ${n === 1 ? 'rider is' : 'riders are'}\ncommitted!`;

export function RideCard({ ride, trail, me, pinned, onOpen, onShare }) {
  const mine = ride.RidersCommited.includes(me);
  return (
    <div className={`card ${pinned ? 'arrived' : ''}`} role="button" tabIndex={0} onClick={onOpen}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onOpen())}>
      <div className="head">
        <h2>{rideTitle(ride, trail)}</h2>
        <button className="share" aria-label="Share ride" onClick={(e) => { e.stopPropagation(); onShare(); }}><Icon name="share" /></button>
      </div>
      <div className="body">
        <CalendarBadge ride={ride} />
        <div className="facts">
          <TrailFacts trail={trail} />
          <div className="r" style={{ borderTop: '1px solid var(--mTBselectedDarkGray)' }}>
            <span className="riders"><Icon name="ridersBike" /><span style={{ whiteSpace: 'pre-line' }}>{ridersText(ride.RidersCommited.length)}</span></span>
            <span className={`status ${mine ? 'yes' : ''}`}>{mine ? <>You are<br />committed!</> : <>You haven’t<br />committed</>}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function TrailCard({ trail, selected, onPick }) {
  return (
    <button className={`card selectable ${selected ? 'sel' : ''}`} onClick={onPick} aria-pressed={selected}>
      <Checkbox on={selected} />
      <span className="tc"><span className="head"><h2>{trail.TrailName}</h2></span><TrailFacts trail={trail} large /></span>
    </button>
  );
}

export function RiderTile({ rider, selected, onToggle }) {
  const { style } = riderLook(rider.RiderCode);
  return (
    <button className={`tile s${style} ${selected ? 'sel' : ''}`} onClick={onToggle} aria-pressed={selected}>
      <Checkbox on={selected} />
      <Face code={rider.RiderCode} />
      <span className="nm">{rider['First name']}<br />{rider['Last name']}</span>
    </button>
  );
}

// Figma "checkbox": an outlined square, with the checkmark when selected.
export function Checkbox({ on }) {
  return <span className={`checkbox ${on ? 'on' : ''}`} aria-hidden="true">{on && <Icon name="check" />}</span>;
}

export function Toggle({ on, onChange }) {
  return (
    <button className={`toggle ${on ? 'on' : ''}`} role="switch" aria-checked={on} onClick={() => onChange(!on)}>
      <span className="track"><span className="knob" /></span>
      <b>{on ? 'public ride' : 'private ride'}</b>
      <small>{on ? 'anyone can join' : 'for invitees-only'}</small>
    </button>
  );
}

const WX_ICON = { cloudy: 'w_cloudy', sun: 'w_sun', heavyRain: 'w_heavyRain', snow: 'w_snow', thunderstorm: 'w_thunder', partlyCloudy: 'w_partly', rain: 'w_rain' };
export function WeatherCard({ state }) {
  if (!state || state.status === 'loading') return <div className="wx loading" aria-label="Loading weather"><span className="main" /></div>;
  if (state.status === 'ok') return (
    <div className="wx" key={state.text + state.high}>
      <Icon name={WX_ICON[state.icon] || 'w_cloudy'} />
      <div className="main"><small>Weather that day</small><b>{state.text}</b>
        {state.sample && <span className="tag">Sample forecast — the live one shows on your published site</span>}</div>
      <div className="nums">low: {state.low}° F<br />high: {state.high}° F{state.wind != null && <><br />wind: {state.wind} mph</>}</div>
    </div>
  );
  // Figma "weatherDataAvailable4": no forecast for that day
  return (
    <div className="wx">
      <Icon name="w_none" />
      <div className="main"><small>No weather data</small>
        <b className="big">{state.status === 'tooFar' ? 'Try an earlier day' : 'Try again later'}</b></div>
    </div>
  );
}

// Banners and toasts can overlay any screen (journey notes).
export function Notifications({ items, onAction }) {
  return (
    <div className="overlay" aria-live="polite">
      {items.map((n) => n.kind === 'toast' ? (
        <div key={n.id} className={`note toast ${n.leaving ? 'leaving' : ''}`} role="status">
          <div className="top"><p>{n.text}</p>
            <button className="x" aria-label="Dismiss" onClick={() => onAction(n, 'dismiss')}><Icon name="close" /></button></div>
        </div>
      ) : (
        <div key={n.id} className={`note ${n.leaving ? 'leaving' : ''}`} role="alert">
          <div className="top"><p>{n.text}</p>
            <button className="x" aria-label="Dismiss" onClick={() => onAction(n, 'dismiss')}><Icon name="close" /></button></div>
          <div className="acts">
            <button onClick={() => onAction(n, 'details')}>Details</button><i />
            <button className="warm" onClick={() => onAction(n, 'commit')}>Commit</button>
          </div>
        </div>
      ))}
    </div>
  );
}

export function useLater(value, ms) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}
