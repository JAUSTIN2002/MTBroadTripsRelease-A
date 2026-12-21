// Release A: ride selection and ride creation, with two (or more) sample
// riders chosen on a temporary page until log-in arrives in Release B.
//
// Journeys covered: 01-B (create and publish a ride), 03-A (commit),
// 03-B (uncommit), 11-A (in-app invitation banner), plus the notes that
// apply to all journeys (overlays, 4-second toasts, 1/8-1/4 s easing).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { makeStore, fallbackStore } from './data/store.js';
import { weatherFor, sampleWeather } from './weather.js';
import { to24, zonedToDate } from './time.js';
import WhenPicker from './components/WhenPicker.jsx';
import MapView from './components/MapView.jsx';
import {
  Icon, Face, TopBar, BottomNav, RideCard, TrailCard, RiderTile, Toggle, CalendarBadge,
  WeatherCard, Notifications, riderName, whenOf, setRiderOrder, rideTitle,
} from './components/ui.jsx';

const hot = typeof window !== 'undefined' ? window.claude?.hot : undefined;
const saved = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
const keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage unavailable */ } };

function defaultWhen() {
  const d = new Date(); d.setDate(d.getDate() + 3);
  return { y: d.getFullYear(), m: d.getMonth(), d: d.getDate(), h: 9, min: 0, ampm: 'AM', tz: 'America/New_York' };
}
const newDraft = () => ({ trail: null, invited: [], isPublic: true, when: defaultWhen(), words: [null, null, null] });
const startOf = (w) => zonedToDate(w.y, w.m, w.d, to24(w.h, w.ampm), w.min, w.tz);
const UPCOMING_GRACE = 2 * 3600 * 1000; // a ride stays listed until 2 h after it starts

export default function App() {
  const boot = hot?.data || {};
  const [store, setStore] = useState(() => makeStore());
  const [notice, setNotice] = useState(null);
  const [data, setData] = useState(null);
  const [me, setMe] = useState(() => saved('njrt.me', null));
  const [nav, setNav] = useState(boot.nav || { screen: saved('njrt.me', null) ? 'rides' : 'role', dir: 'fade' });
  const [draft, setDraft] = useState(() => {
    const d = { ...newDraft(), ...(boot.draft || {}) };
    return d.when && startOf(d.when) < new Date() ? { ...d, when: defaultWhen() } : d;
  });
  const [pinned, setPinned] = useState(null);
  const [notes, setNotes] = useState([]);
  const [busy, setBusy] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  // Keep the screen and unfinished ride through a page reload in the preview.
  const snap = useRef({}); snap.current = { nav, draft };
  useEffect(() => { hot?.snapshot?.(() => snap.current); }, []);

  // ---------- notifications ----------
  const dropNote = useCallback((id) => {
    setNotes((ns) => ns.map((n) => (n.id === id ? { ...n, leaving: true } : n)));
    setTimeout(() => setNotes((ns) => ns.filter((n) => n.id !== id)), 160);
  }, []);
  const toast = useCallback((text, replaceId) => {
    const id = Math.random().toString(36).slice(2);
    setNotes((ns) => [...ns.filter((n) => n.kind === 'toast' ? false : n.id !== replaceId), { id, kind: 'toast', text }]);
    setTimeout(() => dropNote(id), 4000); // "notification toasts disappear after 4 seconds"
  }, [dropNote]);

  // ---------- loading ----------
  const load = useCallback(async () => {
    try {
      setData(await store.load());
    } catch (e) {
      if (store.mode === 'live') {
        const fb = fallbackStore(e.message);
        setNotice({ err: true, text: `Couldn’t reach Supabase (${e.message}). Showing sample data on this device only.` });
        setStore(fb);
      } else toast('Something went wrong loading rides');
    }
  }, [store, toast]);

  useEffect(() => {
    if (store.mode === 'sample' && store.reason === 'no-key') setNotice({ text: 'Preview mode: sample data, saved on this device only' });
    load();
    let t = 0;
    const later = () => { clearTimeout(t); t = setTimeout(load, 150); };
    const off = store.subscribe(later);
    const poll = store.mode === 'live' ? setInterval(load, 20000) : 0; // backup for live updates
    const vis = () => document.visibilityState === 'visible' && load();
    document.addEventListener('visibilitychange', vis);
    return () => { off(); clearInterval(poll); clearTimeout(t); document.removeEventListener('visibilitychange', vis); };
  }, [store, load]);

  if (data) setRiderOrder(data.riders.map((r) => r.RiderCode));
  const ridersBy = useMemo(() => Object.fromEntries((data?.riders || []).map((r) => [r.RiderCode, r])), [data]);
  const trailsBy = useMemo(() => Object.fromEntries((data?.trails || []).map((t) => [t.TrailUniqueAlphaNumericID, t])), [data]);
  const meRider = ridersBy[me];

  const visibleRides = useMemo(() => {
    if (!data || !me) return [];
    const now = Date.now();
    return data.rides
      .filter((r) => !r.start || r.start.getTime() > now - UPCOMING_GRACE)
      .filter((r) => r.isPublic || r.invitedRiders.includes(me) || r.organizer === me || r.RidersCommited.includes(me))
      .sort((a, b) => (a.rideUniqueAlphaNumericID === pinned ? -1 : b.rideUniqueAlphaNumericID === pinned ? 1 : (a.start || Infinity) - (b.start || Infinity)));
  }, [data, me, pinned]);

  // ---------- invitation banners (journey 11-A) ----------
  useEffect(() => {
    if (!data || !me) return;
    const seen = new Set(saved(`njrt.seen.${me}`, []));
    const fresh = data.rides.filter((r) => r.invitedRiders.includes(me) && !seen.has(r.rideUniqueAlphaNumericID)
      && !r.RidersCommited.includes(me) && (!r.start || r.start > new Date()));
    if (!fresh.length) return;
    setNotes((ns) => {
      const have = new Set(ns.map((n) => n.rideId));
      const add = fresh.filter((r) => !have.has(r.rideUniqueAlphaNumericID)).map((r) => {
        const w = whenOf(r);
        const who = ridersBy[r.organizer]?.['First name'] || 'Someone';
        return { id: `inv-${r.rideUniqueAlphaNumericID}`, kind: 'banner', rideId: r.rideUniqueAlphaNumericID,
          text: `${who} invited you to a new ride: ${rideTitle(r, trailsBy[r.Trail])}, ${w.weekday} ${w.monthShort} ${w.day} at ${w.time} ${w.tz}` };
      });
      return add.length ? [...ns, ...add] : ns;
    });
  }, [data, me, ridersBy, trailsBy]);

  const markSeen = (rideId) => {
    const k = `njrt.seen.${me}`;
    keep(k, [...new Set([...saved(k, []), rideId])]);
  };

  // ---------- actions ----------
  const go = (screen, extra = {}, dir = 'fwd') => setNav({ screen, dir, ...extra });
  const patchRide = (id, fn) => setData((d) => d && { ...d, rides: d.rides.map((r) => (r.rideUniqueAlphaNumericID === id ? fn(r) : r)) });

  const commit = async (rideId, replaceNoteId) => {
    patchRide(rideId, (r) => ({ ...r, RidersCommited: [...new Set([...r.RidersCommited, me])] }));
    try { await store.commit(rideId, me); toast('Ride committed', replaceNoteId); }
    catch (e) { toast(`Couldn’t commit: ${e.message}`); }
    load();
  };
  const uncommit = async (rideId) => {
    patchRide(rideId, (r) => ({ ...r, RidersCommited: r.RidersCommited.filter((x) => x !== me) }));
    go('rides', {}, 'back'); // journey 03-B.6: return to the Rides page
    try { await store.uncommit(rideId, me); } catch (e) { toast(`Couldn’t uncommit: ${e.message}`); }
    load();
  };
  const onNote = (n, action) => {
    markSeen(n.rideId);
    if (action === 'commit') commit(n.rideId, n.id);
    else { dropNote(n.id); if (action === 'details') go('detail', { rideId: n.rideId }); }
  };
  const share = async () => {
    setBusy(true);
    try {
      const ride = await store.createRide({
        trail: draft.trail, organizer: me, start: startOf(draft.when), timeZone: draft.when.tz,
        isPublic: draft.isPublic, invited: draft.invited, name: draft.words.join(' '),
      });
      setData((d) => ({ ...d, rides: [...d.rides.filter((r) => r.rideUniqueAlphaNumericID !== ride.rideUniqueAlphaNumericID), ride] }));
      setPinned(ride.rideUniqueAlphaNumericID);
      setDraft(newDraft());
      go('rides', {}, 'back');
      toast(draft.invited.length ? 'Your ride is shared and invitations are sent' : 'Your ride is shared');
      load();
    } catch (e) { toast(`Couldn’t share the ride: ${e.message}`); }
    setBusy(false);
  };
  const pickRider = (code) => {
    keep('njrt.me', code); setMe(code); setPinned(null);
    setNotes((ns) => ns.filter((n) => n.kind === 'toast'));
    go('rides', {}, 'fade');
  };
  const later = (what) => toast(`${what} comes in a later release`);

  // ---------- screens ----------
  const anim = nav.dir === 'back' ? 'anim-back' : nav.dir === 'fade' ? 'anim-fade' : 'anim-fwd';
  let screen = null; let footer = null; let tinted = false; let showNav = true;

  if (!data) screen = <div className="spinner" role="status" aria-label="Loading" />;
  else if (nav.screen === 'role' || !meRider) {
    showNav = false;
    screen = (
      <>
        <div className="rolepage">
          <h1>select user role to be:</h1>
          <div className="roles">
            {data.riders.map((r) => (
              <button key={r.RiderCode} aria-current={r.RiderCode === me ? 'true' : undefined} onClick={() => pickRider(r.RiderCode)}>
                {riderName(r)}
              </button>
            ))}
          </div>
          <p className="proto">
            Temporary page for prototyping. Pick who you are on this phone, and someone else on another phone.
            <button className="link" onClick={() => setConfirmReset(true)}>Reset demo</button>
          </p>
        </div>
      </>
    );
  } else if (nav.screen === 'rides') {
    screen = (
      <>
        <TopBar title="Join a ride" right={
          <button className="who" onClick={() => go('role', {}, 'fade')} aria-label={`Riding as ${riderName(meRider)}. Switch rider`}>
            <Face code={me} /><span>Riding as <b>{meRider['First name']}</b></span> ⇄
          </button>} />
        <div className="list">
          <button className="card new" onClick={() => go('trail')}>
            <div className="head"><h2>Start a new ride</h2><Icon name="plus" className="plus" /></div>
          </button>
          {visibleRides.map((r) => (
            <RideCard key={r.rideUniqueAlphaNumericID} ride={r} trail={trailsBy[r.Trail]} me={me}
              pinned={r.rideUniqueAlphaNumericID === pinned}
              onOpen={() => go('detail', { rideId: r.rideUniqueAlphaNumericID })} onShare={() => later('Sharing')} />
          ))}
          {!visibleRides.length && <p className="empty">No upcoming rides yet. Start one!</p>}
        </div>
      </>
    );
  } else if (nav.screen === 'detail') {
    const r = data.rides.find((x) => x.rideUniqueAlphaNumericID === nav.rideId);
    const t = r && trailsBy[r.Trail];
    if (!r) screen = <><TopBar onBack={() => go('rides', {}, 'back')} back="Ride detail" /><p className="empty">This ride is no longer available.</p></>;
    else {
      tinted = true;
      const mine = r.RidersCommited.includes(me);
      const others = r.RidersCommited.filter((x) => x !== me);
      const n = mine ? others.length : r.RidersCommited.length;
      screen = (
        <>
          <div className="whitetop">
            <TopBar onBack={() => go('rides', {}, 'back')} back="Ride detail" title={rideTitle(r, t)} />
            <MapView lat={t?.['Trail Head Latitude']} lon={t?.['Trail Head Longtitude']} name={t?.TrailName || 'Trailhead'} />
          </div>
          <div className="bottomblock">
            <CalendarBadge ride={r} large />
            <div className="commit">
              <div className="cnt"><Icon name="ridersBike" />
                <span>{mine && n === 0 ? <>You are<br />committed!</> : <>{n} {n === 1 ? 'rider' : 'riders'}{mine ? ' + you' : ''}<br />{n === 1 && !mine ? 'is' : 'are'} committed!</>}</span>
              </div>
              {mine
                ? <button className="btn dark" onClick={() => uncommit(r.rideUniqueAlphaNumericID)}>Uncommit</button>
                : <button className="btn" onClick={() => commit(r.rideUniqueAlphaNumericID)}>Commit</button>}
            </div>
          </div>
        </>
      );
    }
  } else if (nav.screen === 'trail') {
    screen = (
      <>
        <TopBar onBack={() => go('rides', {}, 'back')} title="Select trail" />
        <div className="list">
          {data.trails.map((t) => (
            <TrailCard key={t.TrailUniqueAlphaNumericID} trail={t} selected={draft.trail === t.TrailUniqueAlphaNumericID}
              onPick={() => setDraft({ ...draft, trail: t.TrailUniqueAlphaNumericID })} />
          ))}
        </div>
      </>
    );
    footer = <button className="btn" disabled={!draft.trail} onClick={() => go('riders')}>Next</button>;
  } else if (nav.screen === 'riders') {
    const toggle = (c) => setDraft({ ...draft, invited: draft.invited.includes(c) ? draft.invited.filter((x) => x !== c) : [...draft.invited, c] });
    screen = (
      <>
        <TopBar onBack={() => go('trail', {}, 'back')} back="Select trail" title="Add riders" />
        <div className="tiles">
          {data.riders.filter((r) => r.RiderCode !== me).map((r) => (
            <RiderTile key={r.RiderCode} rider={r} selected={draft.invited.includes(r.RiderCode)} onToggle={() => toggle(r.RiderCode)} />
          ))}
        </div>
      </>
    );
    footer = <><Toggle on={draft.isPublic} onChange={(isPublic) => setDraft({ ...draft, isPublic })} />
      <button className="btn" onClick={() => go('when')}>Next</button></>;
  } else if (nav.screen === 'when') {
    screen = (
      <>
        <TopBar onBack={() => go('riders', {}, 'back')} back="Add riders" title="Choose when" />
        <WhenPicker value={draft.when} onChange={(w) => setDraft((d) => ({ ...d, when: typeof w === 'function' ? w(d.when) : w }))} />
        <Weather trail={trailsBy[draft.trail]} when={draft.when} live={store.mode === 'live'} />
      </>
    );
    const past = startOf(draft.when) < new Date();
    footer = <>
      {past && <span style={{ fontSize: 13, color: 'var(--mTBselectedState)' }}>Pick a time later than now.</span>}
      <button className="btn" disabled={past || !draft.trail} onClick={() => go('name')}>Next</button>
    </>;
  } else if (nav.screen === 'name') {
    // Step 4 (01-B): pick one word per column; the three words are the ride's name.
    const pick = (col, w) => setDraft((d) => {
      const words = [...d.words]; words[col] = words[col] === w ? null : w; return { ...d, words };
    });
    screen = (
      <>
        <TopBar onBack={() => go('when', {}, 'back')} back="Choose when" title="Name your ride" />
        <div className="naming">
          <h2>Pick 3 words:</h2>
          <div className="wordcols">
            {(data.words || [[], [], []]).map((col, c) => (
              <div key={c} className="wordcol" role="group" aria-label={`Word ${c + 1}`}>
                {col.map((w) => {
                  const on = draft.words[c] === w;
                  return (
                    <button key={w} className={`namepart ${on ? 'on' : ''}`} aria-pressed={on}
                      disabled={draft.words[c] != null && !on} onClick={() => pick(c, w)}>{w}</button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </>
    );
    const ready = draft.words.every(Boolean);
    const past = startOf(draft.when) < new Date();
    footer = <>
      {past && <span style={{ fontSize: 13, color: 'var(--mTBselectedState)' }}>The time you picked has passed. Go back to choose a later one.</span>}
      <button className="btn" disabled={busy || !ready || past || !draft.trail} onClick={share}>{busy ? 'Sharing…' : 'Share ride'}</button>
    </>;
  }

  return (
    <div className="phone">
      {notice && <div className={`modebar ${notice.err ? 'err' : ''}`}>{notice.text}</div>}
      <main className={`screen ${tinted ? 'tinted' : ''}`} key={`${nav.screen}-${nav.rideId || ''}`}>
        <div className={`${anim} fill`}>{screen}</div>
      </main>
      {footer && <div className="footer">{footer}</div>}
      {showNav && data && <BottomNav onOther={later} />}
      <Notifications items={notes} onAction={onNote} />
      {confirmReset && (
        <div className="dialog" role="dialog" aria-modal="true">
          <div>
            <p>Reset the demo for everyone? Rides made in the app are deleted and all commitments are cleared.</p>
            <div className="btns">
              <button className="btn dark" onClick={() => setConfirmReset(false)}>Cancel</button>
              <button className="btn" onClick={async () => {
                setConfirmReset(false);
                try { await store.reset(); keep(`njrt.seen.${me}`, []); setPinned(null); toast('Demo reset'); load(); }
                catch (e) { toast(`Couldn’t reset: ${e.message}`); }
              }}>Reset</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Weather for the chosen trail and time (journey 01-B.4).
function Weather({ trail, when, live }) {
  const [state, setState] = useState({ status: 'loading' });
  const start = startOf(when).getTime();
  useEffect(() => {
    let off = false;
    const lat = trail?.['Trail Head Latitude']; const lon = trail?.['Trail Head Longtitude'];
    setState({ status: 'loading' });
    const t = setTimeout(async () => {
      const at = new Date(start);
      let res;
      if (lat == null || lon == null) res = { status: 'none' };
      else {
        try { res = await weatherFor(lat, lon, at); }
        catch { res = live ? { status: 'none' } : sampleWeather(at); }
      }
      if (!off) setState(res);
    }, 250); // wait until the wheel or calendar settles
    return () => { off = true; clearTimeout(t); };
  }, [trail, start, live]);
  return <WeatherCard state={state} />;
}
