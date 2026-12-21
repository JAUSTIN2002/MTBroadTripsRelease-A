// Weather from the US National Weather Service (api.weather.gov).
// No account or key. US locations only, about 7 days ahead.
// Where the service can't be reached (e.g. the claude.ai preview), a clearly
// labelled sample forecast is shown instead.
import { ymdIn } from './time.js';

const API = 'https://api.weather.gov';
const pointCache = new Map();
const forecastCache = new Map(); // url -> { at, data }

async function getJSON(url) {
  const res = await fetch(url, { headers: { Accept: 'application/geo+json' } });
  if (!res.ok) throw new Error(`Weather service answered ${res.status}`);
  return res.json();
}

async function point(lat, lon) {
  const key = `${lat.toFixed(4)},${lon.toFixed(4)}`; // the service wants at most 4 decimals
  if (!pointCache.has(key)) pointCache.set(key, getJSON(`${API}/points/${key}`).then((j) => j.properties));
  try { return await pointCache.get(key); } catch (e) { pointCache.delete(key); throw e; }
}

async function forecast(url) {
  const hit = forecastCache.get(url);
  if (hit && Date.now() - hit.at < 15 * 60 * 1000) return hit.data;
  const data = (await getJSON(url)).properties.periods;
  forecastCache.set(url, { at: Date.now(), data });
  return data;
}

// Match the forecast words to the eight icons in the Figma "Icon_weather" set.
export function iconFor(text = '') {
  const t = text.toLowerCase();
  if (/thunder|t-storm/.test(t)) return 'thunderstorm';
  if (/snow|sleet|flurr|ice|wintry|blizzard|freezing/.test(t)) return 'snow';
  if (/heavy rain|heavy showers/.test(t)) return 'heavyRain';
  if (/rain|shower|drizzle/.test(t)) return 'rain';
  if (/partly|mostly sunny|mostly clear|few clouds/.test(t)) return 'partlyCloudy';
  if (/sunny|clear|fair/.test(t)) return 'sun';
  if (/cloud|overcast|fog|haze|smoke|dust|mist/.test(t)) return 'cloudy';
  return 'cloudy'; // closest general match
}

const parseWind = (s = '') => { const n = s.match(/\d+/g); return n ? Math.max(...n.map(Number)) : null; };

/**
 * Weather for a ride starting at `start` at a trailhead.
 * Returns { status: 'ok', icon, text, low, high, wind, sample }
 *      or { status: 'tooFar' } or throws.
 */
export async function weatherFor(lat, lon, start) {
  const p = await point(lat, lon);
  const tz = p.timeZone;
  const [hourly, daily] = await Promise.all([forecast(p.forecastHourly), forecast(p.forecast)]);
  const t = start.getTime();
  const hour = hourly.find((h) => new Date(h.startTime).getTime() <= t && t < new Date(h.endTime).getTime());
  const day = ymdIn(start, tz);
  const sameDay = (iso) => { const d = ymdIn(new Date(iso), tz); return d.y === day.y && d.m === day.m && d.d === day.d; };
  const dayPart = daily.find((x) => x.isDaytime && sameDay(x.startTime));
  const nightPart = daily.find((x) => !x.isDaytime && sameDay(x.startTime));
  if (!hour && !dayPart && !nightPart) return { status: 'tooFar' };
  const temps = [dayPart?.temperature, nightPart?.temperature, hour?.temperature].filter((x) => x != null);
  const text = hour?.shortForecast || dayPart?.shortForecast || nightPart?.shortForecast;
  return {
    status: 'ok', sample: false, text, icon: iconFor(text),
    high: dayPart?.temperature ?? Math.max(...temps),
    low: nightPart?.temperature ?? Math.min(...temps),
    wind: parseWind(hour?.windSpeed || dayPart?.windSpeed || nightPart?.windSpeed),
  };
}

// Sample forecast for previews without internet access to weather.gov.
// Same 7-day limit as the real service, so the screen behaves the same.
export function sampleWeather(start) {
  const days = (start - Date.now()) / 86400000;
  if (days > 7) return { status: 'tooFar' };
  const k = Math.floor(start.getTime() / 86400000);
  const opts = [['Sunny', 'sun'], ['Partly Sunny', 'partlyCloudy'], ['Mostly Cloudy', 'cloudy'], ['Chance Rain Showers', 'rain'], ['Heavy Rain', 'heavyRain'], ['Chance Showers And Thunderstorms', 'thunderstorm'], ['Light Snow Likely', 'snow']];
  const [text, icon] = opts[k % opts.length];
  const high = 34 + ((k * 7) % 18);
  return { status: 'ok', sample: true, text, icon, high, low: high - 9 - (k % 5), wind: 4 + (k % 11) };
}
