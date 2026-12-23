// Starting data for the pilot area.
// The area centre and the shelters are real places, with positions from OpenStreetMap.
// The shelters were used as flood relief centres (PPS) for Taman Sri Muda residents in past floods.
// Shelter capacity, the reports and the aid posts are made up for the demo.

const AREA = {
  name: 'Taman Sri Muda, Shah Alam',
  center: { lat: 3.0325, lng: 101.5345 }
};

const SHELTERS = [
  {
    id: 's1', name: 'SK Taman Sri Muda', address: 'Jalan Nyaman 25/20, Seksyen 25, Shah Alam',
    mapsQuery: 'Sekolah Kebangsaan Taman Sri Muda, Jalan Nyaman 25/20, Seksyen 25, Shah Alam',
    lat: 3.032189, lng: 101.529296, capacity: 300, occupied: 286, facilities: ['Hot meals', 'Wheelchair access']
  },
  {
    id: 's2', name: 'Dewan Kenanga, Seksyen 28', address: 'Jalan Tanah Liat 28/37, Seksyen 28, Shah Alam',
    mapsQuery: 'Dewan Kenanga, Jalan Tanah Liat 28/37, Seksyen 28, Shah Alam',
    lat: 3.0051698, lng: 101.560034, capacity: 250, occupied: 120, facilities: ['Hot meals', 'Medical post', 'Pets allowed']
  },
  {
    id: 's3', name: 'CIAST, Seksyen 19', address: 'Lebuhraya Kemuning–Shah Alam, Seksyen 19, Shah Alam',
    mapsQuery: 'CIAST Centre for Instructor and Advanced Skill Training, Seksyen 19, Shah Alam',
    lat: 3.0543914, lng: 101.5249241, capacity: 600, occupied: 190, facilities: ['Hot meals', 'Medical post', 'Wheelchair access', 'Showers']
  }
];

// Reports from the sensor simulator's residents. `from` is the first scenario they appear in.
const REPORTS = [
  { id: 'sim-r5', lat: 3.0356, lng: 101.5317, depth: 'above', note: 'Family on the roof, needs a boat', trapped: true, minutesAgo: 3, from: 'flood' },
  { id: 'sim-r1', lat: 3.0338, lng: 101.5332, depth: 'knee', note: 'Water rising fast next to the playground', trapped: false, minutesAgo: 4, from: 'warning' },
  { id: 'sim-r2', lat: 3.0313, lng: 101.5361, depth: 'ankle', note: 'Drain overflowing onto the road', trapped: false, minutesAgo: 9, from: 'rain' },
  { id: 'sim-r3', lat: 3.0347, lng: 101.5359, depth: 'waist', note: 'Cars under water, road closed', trapped: false, minutesAgo: 15, from: 'warning' },
  { id: 'sim-r4', lat: 3.0306, lng: 101.5326, depth: 'knee', note: '', trapped: false, minutesAgo: 22, from: 'warning' },
  { id: 'sim-r6', lat: 3.0298, lng: 101.5373, depth: 'ankle', note: 'Water coming into the shop lots', trapped: false, minutesAgo: 40, from: 'rain' }
];

const AID = [
  { id: 'seed-a1', kind: 'need', type: 'Boat', name: 'Aisyah', place: 'Block C flats', text: 'My elderly parents are on the first floor and the stairs are flooded.', minutesAgo: 6, status: 'open' },
  { id: 'seed-a4', kind: 'offer', type: 'Boat', name: 'Hafiz', place: 'Main road', text: 'Kayak and life jackets, can carry two people at a time.', minutesAgo: 10, status: 'open' },
  { id: 'seed-a2', kind: 'need', type: 'Food and water', name: 'Siti', place: 'Block C flats', text: 'Family of six, no clean water since this morning.', minutesAgo: 18, status: 'open' },
  { id: 'seed-a3', kind: 'need', type: 'Medical', name: 'Ravi', place: 'Near the surau', text: 'Need somewhere to keep insulin cold, the power is out.', minutesAgo: 25, status: 'open' },
  { id: 'seed-a5', kind: 'offer', type: 'Food and water', name: 'Mei Ling', place: 'Seksyen 25', text: '40 packed meals and bottled water from our restaurant.', minutesAgo: 30, status: 'open' },
  { id: 'seed-a6', kind: 'offer', type: 'Transport', name: 'Daniel', place: 'Seksyen 25', text: '4x4 pickup, can move people and bags to a shelter.', minutesAgo: 45, status: 'open' },
  { id: 'seed-a7', kind: 'need', type: 'Shelter', name: 'Farah', place: 'By the playground', text: 'Need a place for two cats while we stay at the shelter.', minutesAgo: 50, status: 'matched', matchedWith: 'Kumar' }
];

module.exports = { AREA, SHELTERS, REPORTS, AID };
