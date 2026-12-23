// The rescue simulator. There is no real rescue team, so after an SOS is sent the server moves it
// through these steps on a timer and tells every open page about each change.
// The timings are short so the whole rescue can be shown in a presentation.

const store = require('../data/store');
const { broadcast } = require('./events');
const { km } = require('../utils/geo');

const STEPS = {
  received: { next: 'on_the_way', seconds: 4 },
  on_the_way: { next: 'nearby', seconds: 16 },
  nearby: { next: 'arrived', seconds: 8 },
  searching: { next: 'arrived', seconds: 8 }, // after "Not yet": the crew looks again
  arrived: null // waits for the person to answer "Yes, I'm safe" or "Not yet"
};

const BOAT_START_KM = 1.5; // the boat sets off at most this far away
const timers = new Map();

// The boat leaves from the nearest shelter, or from a point 1.5 km away in that direction if the shelter is further.
async function planBoat(sos) {
  const shelters = await store.listShelters();
  const base = shelters.reduce((best, s) => (km(sos, s) < km(sos, best) ? s : best));
  const distance = km(sos, base);
  const t = distance > BOAT_START_KM ? BOAT_START_KM / distance : 1;
  const from = distance < 0.05
    ? { lat: sos.lat + 0.004, lng: sos.lng }
    : { lat: sos.lat + (base.lat - sos.lat) * t, lng: sos.lng + (base.lng - sos.lng) * t };
  return { from, base: base.name };
}

async function enter(id, status) {
  clearTimeout(timers.get(id));
  timers.delete(id);

  const step = STEPS[status];
  const now = Date.now();
  const sos = await store.updateSos(id, {
    status,
    stepStartedAt: new Date(now).toISOString(),
    stepEndsAt: step ? new Date(now + step.seconds * 1000).toISOString() : null
  });
  if (!sos) return null;

  if (step) timers.set(id, setTimeout(() => enter(id, step.next), step.seconds * 1000));
  broadcast('sos');
  return sos;
}

async function start(id) {
  const sos = await store.getSos(id);
  await store.updateSos(id, { boat: await planBoat(sos) });
  return enter(id, 'received');
}

// "Not yet": the crew searches again, then asks again
const searchAgain = id => enter(id, 'searching');

async function finish(id, status) {
  clearTimeout(timers.get(id));
  timers.delete(id);
  const sos = await store.updateSos(id, { status, stepStartedAt: new Date().toISOString(), stepEndsAt: null });
  broadcast('sos');
  return sos;
}

module.exports = { start, searchAgain, finish };
