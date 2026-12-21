// Sample data: a copy of the Supabase tables (December 2026), used when the
// app can't reach Supabase, e.g. in the claude.ai preview. Placeholder values
// that aren't in Supabase yet are marked PLACEHOLDER.

export const SAMPLE_RIDERS = [
  { 'First name': 'Tara', 'Last name': 'Bose', RiderCode: 'Rider1000000001' },
  { 'First name': 'Kiran', 'Last name': 'Caan', RiderCode: 'Rider1000000002' },
  { 'First name': 'Neil', 'Last name': 'Gill', RiderCode: 'Rider1000000003' },
  { 'First name': 'Rohan', 'Last name': 'Bodhi', RiderCode: 'Rider1000000004' },
  { 'First name': 'Kai', 'Last name': 'MacDougal', RiderCode: 'Rider1000000005' },
];

export const SAMPLE_TRAILS = [
  { TrailName: '6 Mile Run', RideLocation: 'Phoenix', RideTrailName: 'Desert Sands', RideDistance: '8.9 miles', RideDuration: '3h 7m', 'Trail Head Latitude': 40.466605, 'Trail Head Longtitude': -74.5577774047852, TrailUniqueAlphaNumericID: 'Trail1000000001', Difficulty: 'Difficult' /* PLACEHOLDER */ },
  { TrailName: 'Cedar Grove Ride', RideLocation: 'Cedar Grove, NJ', RideTrailName: 'Lenape', RideDistance: '3.0 miles', RideDuration: '45m', 'Trail Head Latitude': 40.86098, 'Trail Head Longtitude': -74.2155456542969, TrailUniqueAlphaNumericID: 'Trail1000000002', Difficulty: 'Easy' /* PLACEHOLDER */ },
  { TrailName: 'Silver Mine', RideLocation: 'Mine Hill, NJ', RideTrailName: 'Mine Hill Sundays', RideDistance: '4.5 miles', RideDuration: '1h 5m', 'Trail Head Latitude': 40.862302, 'Trail Head Longtitude': -74.6198501586914, TrailUniqueAlphaNumericID: 'Trail1000000003', Difficulty: 'Moderate' /* PLACEHOLDER */ },
  { TrailName: 'Snow packin', RideLocation: 'Burlington', RideTrailName: 'Mansfield Run', RideDistance: '6.7 miles', RideDuration: '2h 6m', 'Trail Head Latitude': 40.862302, 'Trail Head Longtitude': -74.6198501586914, TrailUniqueAlphaNumericID: 'Trail1000000004', Difficulty: 'Moderate' /* PLACEHOLDER */ },
];

const preset = (id, trail, iso) => ({
  rideUniqueAlphaNumericID: id, Trail: trail, rideStart: iso, timeZoneName: 'America/New_York',
  organizer: null, isPublic: true, invitedRiders: [], isPreset: true, RidersCommited: [], createdAt: '2026-12-01T00:00:00Z',
});

export const SAMPLE_RIDES = [
  preset('Ride1000000001', 'Trail1000000001', '2027-03-05T22:00:00Z'),
  preset('Ride1000000002', 'Trail1000000002', '2027-10-02T13:00:00Z'),
  preset('Ride1000000003', 'Trail1000000004', '2027-01-06T20:00:00Z'),
  preset('Ride1000000004', 'Trail1000000003', '2027-02-04T21:00:00Z'),
];

// Copy of the "ride naming words" table (December 21, 2026).
export const SAMPLE_WORDS = [
  { word1: 'Happy', word3: 'tree', word2: 'roamer' },
  { word1: 'Joyful', word3: 'leaf', word2: 'moseyer' },
  { word1: 'Fast', word3: 'moss', word2: 'rambler' },
  { word1: 'Swift', word3: 'fern', word2: 'drifter' },
  { word1: 'Tall', word3: 'acorn', word2: 'ambler' },
  { word1: 'Lively', word3: 'branch', word2: 'rover' },
  { word1: 'Bright', word3: 'brook', word2: 'strayer' },
  { word1: 'Sunny', word3: 'deer', word2: 'trekker' },
  { word1: 'Loud', word3: 'fox', word2: 'hiker' },
  { word1: 'Quiet', word3: 'owl', word2: 'floater' },
  { word1: 'Warm', word3: 'pine', word2: 'charger' },
  { word1: 'Crisp', word3: 'rock', word2: 'dasher' },
  { word1: 'Soft', word3: 'log', word2: 'rusher' },
  { word1: 'Sturdy', word3: 'trail', word2: 'stormer' },
  { word1: 'Kind', word3: 'lichen', word2: 'stalker' },
  { word1: 'Brave', word3: 'berry', word2: 'raider' },
  { word1: 'Calm', word3: 'stream', word2: 'bolter' },
  { word1: 'Clean', word3: 'bark', word2: 'crasher' },
  { word1: 'Fresh', word3: 'flower', word2: 'lunger' },
  { word1: 'Sweet', word3: 'root', word2: 'thumper' },
];
