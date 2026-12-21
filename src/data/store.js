// The data layer. Screens only talk to this file, so where the data comes
// from (Supabase, or sample data on this device) can change without
// touching any screen.
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from '../config.js';
import { SAMPLE_RIDERS, SAMPLE_TRAILS, SAMPLE_RIDES, SAMPLE_WORDS } from './sample.js';

// The three word columns of "ride naming words", in the order they appear in
// the table and on the "Name your ride" screen. The ride's name joins them in
// this order, e.g. "Happy Tree Roamer". Swap entries here to change the order.
export const WORD_COLUMNS = ['word1', 'word3', 'word2'];
const cap = (w) => w.charAt(0).toUpperCase() + w.slice(1);
const wordLists = (rows) => WORD_COLUMNS.map((c) =>
  [...new Set(rows.map((r) => (r[c] || '').trim()).filter(Boolean).map(cap))]);
import { partsIn, tzShort } from '../time.js';

const normRide = (r) => ({
  ...r,
  RidersCommited: r.RidersCommited || [],
  invitedRiders: r.invitedRiders || [],
  isPublic: r.isPublic !== false,
  timeZoneName: r.timeZoneName || 'America/New_York',
  start: r.rideStart ? new Date(r.rideStart) : null,
});

// ---------------- Supabase -----------------------------------------------
function liveStore() {
  const db = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
  const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
  return {
    mode: 'live',
    async load() {
      const [riders, trails, rides, words] = await Promise.all([
        db.from('Riders').select('*').order('RiderCode').then(ok),
        db.from('trails').select('*').order('TrailName').then(ok),
        db.from('Rides').select('*').then(ok),
        db.from('ride naming words').select('*').then(ok),
      ]);
      if (!riders.length || !trails.length || !words.length) throw new Error('Riders, trails or naming words could not be read. Has release-a.sql been run?');
      return { riders, trails, rides: rides.map(normRide), words: wordLists(words) };
    },
    async createRide({ trail, organizer, start, timeZone, isPublic, invited, name }) {
      return normRide(ok(await db.rpc('create_ride', {
        p_trail: trail, p_organizer: organizer, p_start: start.toISOString(), p_time_zone: timeZone,
        p_is_public: isPublic, p_invited: invited, p_name: name,
      })));
    },
    async commit(ride, rider) { return ok(await db.rpc('commit_ride', { p_ride: ride, p_rider: rider })); },
    async uncommit(ride, rider) { return ok(await db.rpc('uncommit_ride', { p_ride: ride, p_rider: rider })); },
    async reset() { ok(await db.rpc('reset_demo')); },
    subscribe(onChange) {
      const ch = db.channel('rides-changes')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'Rides' }, () => onChange())
        .subscribe();
      return () => db.removeChannel(ch);
    },
  };
}

// ---------------- Sample data on this device ------------------------------
const KEY = 'njrt.sampleRides.v1';
function sampleStore(reason) {
  const listeners = new Set();
  const read = () => {
    try { const s = localStorage.getItem(KEY); if (s) return JSON.parse(s); } catch { /* storage unavailable */ }
    return structuredClone(SAMPLE_RIDES);
  };
  let rides = read();
  const save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(rides)); } catch { /* storage unavailable */ }
    listeners.forEach((f) => f());
  };
  const wait = () => new Promise((r) => setTimeout(r, 250)); // feel like a network call
  const find = (id) => { const r = rides.find((x) => x.rideUniqueAlphaNumericID === id); if (!r) throw new Error('Unknown ride'); return r; };
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return {
    mode: 'sample', reason,
    async load() {
      await wait();
      return { riders: SAMPLE_RIDERS, trails: SAMPLE_TRAILS, rides: rides.map(normRide), words: wordLists(SAMPLE_WORDS) };
    },
    async createRide({ trail, organizer, start, timeZone, isPublic, invited, name }) {
      await wait();
      if (start < new Date()) throw new Error('The ride must start in the future');
      let code;
      do { code = Array.from({ length: 10 }, () => chars[Math.floor(Math.random() * chars.length)]).join(''); }
      while (rides.some((r) => r.rideUniqueAlphaNumericID === code));
      const p = partsIn(start, timeZone);
      const row = {
        rideUniqueAlphaNumericID: code, rideName: name, Trail: trail, rideStart: start.toISOString(), timeZoneName: timeZone,
        month: p.monthShort, dayOfWeek: p.weekday, time: p.time, timeZone: tzShort(timeZone), dayOfMonth: p.day, year: p.year,
        organizer, isPublic, invitedRiders: invited.filter((r) => r !== organizer), RidersCommited: [organizer],
        isPreset: false, createdAt: new Date().toISOString(),
      };
      rides.push(row); save();
      return normRide(row);
    },
    async commit(id, rider) {
      await wait(); const r = find(id);
      if (!r.RidersCommited.includes(rider)) r.RidersCommited.push(rider);
      save(); return r.RidersCommited;
    },
    async uncommit(id, rider) {
      await wait(); const r = find(id);
      r.RidersCommited = r.RidersCommited.filter((x) => x !== rider);
      save(); return r.RidersCommited;
    },
    async reset() { await wait(); rides = structuredClone(SAMPLE_RIDES); save(); },
    subscribe(onChange) {
      listeners.add(onChange);
      const onStorage = (e) => { if (e.key === KEY) { rides = read(); onChange(); } };
      addEventListener('storage', onStorage);
      return () => { listeners.delete(onChange); removeEventListener('storage', onStorage); };
    },
  };
}

export function makeStore() {
  return SUPABASE_PUBLISHABLE_KEY ? liveStore() : sampleStore('no-key');
}
export const fallbackStore = (message) => sampleStore(message);
