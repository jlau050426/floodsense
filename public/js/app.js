import { api } from './api.js';

const $ = id => document.getElementById(id);
const $$ = selector => document.querySelectorAll(selector);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const capitalise = s => String(s ?? '').charAt(0).toUpperCase() + String(s ?? '').slice(1);

const VIEWS = ['home', 'map', 'report', 'emergency', 'neighbours'];
const OLD_NAMES = { evacuate: 'emergency', aid: 'neighbours' };
const DEFAULT_AREA = { name: 'Taman Sri Muda, Shah Alam', center: { lat: 3.0325, lng: 101.5345 } };
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

// Colours for the map. They match the --ankle, --knee, ... colours in styles.css.
const MAP = { ankle: '#F0B400', knee: '#F76707', waist: '#E03131', shelter: '#2F9E44', you: '#1C7ED6', ring: '#1C1C1C' };

const LEVELS = {
  Safe: { v: '--safe', bg: '#3F6B47', zone: null },
  Watch: { v: '--watch', bg: '#8A6210', zone: MAP.ankle },
  Warning: { v: '--warning', bg: '#B4532A', zone: MAP.knee },
  Danger: { v: '--danger', bg: '#8E2A1E', zone: MAP.waist }
};

const DEPTH = {
  ankle: { t: 'Ankle deep', s: 'about 15 cm', x: '--ankle', c: MAP.ankle, h: 16, r: 7 },
  knee: { t: 'Knee deep', s: 'about 50 cm', x: '--knee', c: MAP.knee, h: 40, r: 8 },
  waist: { t: 'Waist deep', s: 'about 1 m', x: '--waist', c: MAP.waist, h: 70, r: 10 },
  above: { t: 'Above waist', s: 'over 1.2 m', x: '--waist', c: MAP.waist, h: 94, r: 12 }
};

// Buttons under "What to do now" for each alert level: [text, where it goes, style]
const HOME_ACTIONS = {
  Safe: [['Check my emergency bag', 'emergency:bag'], ['See the flood map', 'map', 'sec']],
  Watch: [['Check my emergency bag', 'emergency:bag'], ['See the flood map', 'map', 'sec']],
  Warning: [['Find a shelter', 'emergency:shelters'], ['See the flood map', 'map', 'sec']],
  Danger: [['Send SOS', 'emergency:sos', 'red'], ['Find a shelter', 'emergency:shelters', 'sec']]
};

const CHECKLIST = [
  'IC, passport and important papers (in a waterproof bag)',
  'Phone charger and a full power bank',
  'Medicine for 3 days',
  'Drinking water and snacks',
  'Torchlight and spare batteries',
  'A change of clothes',
  'Some cash',
  'A whistle'
];

// What this browser remembers between visits
const KEYS = {
  sos: 'floodsense.sos',
  checks: 'floodsense.checklist',
  name: 'floodsense.name',
  reports: 'floodsense.myReports',
  posts: 'floodsense.myPosts',
  helped: 'floodsense.helped'
};

// The rescue steps shown above the SOS message, and how long the boat trip looks in demo minutes
const SOS_STEPS = ['Received', 'On the way', 'Nearby', 'Arrived'];
const SOS_STEP_INDEX = { received: 0, on_the_way: 1, nearby: 2, searching: 2, arrived: 3, safe: 4 };
const DEMO_TRIP_MINUTES = 8;

const state = { forecast: null, reports: [], shelters: [], aid: [], sos: null, sosList: [], checks: {}, filter: 'all' };
// Your location. status: off, finding, on, denied, error or unsupported
const where = { pos: null, status: 'off' };

let map = null;
let layers = null;
const reportMarkers = new Map();
const boatMarkers = new Map();
let shownSos = '';
let pendingFocus = null;
let pendingScroll = null;
let pendingSos = false;
let photoPreview = null;

// ---------- Helpers ----------

function load(key, fallback) {
  try { const value = localStorage.getItem(key); return value ? JSON.parse(value) : fallback; } catch { return fallback; }
}
function save(key, value) {
  try { if (value == null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ }
}
function remember(key, id) {
  save(key, [...load(key, []), id].slice(-50));
}

// Your reports and their secret keys: { reportId: token }
function myReports() {
  const value = load(KEYS.reports, {});
  return value && !Array.isArray(value) ? value : {};
}
function saveMyReport(id, token) {
  const all = myReports();
  all[id] = token;
  for (const old of Object.keys(all).slice(0, -50)) delete all[old];
  save(KEYS.reports, all);
}

// Your SOS and its secret key: { id, token }
function mySos() {
  const value = load(KEYS.sos, null);
  return typeof value === 'string' ? { id: value, token: null } : value;
}

const clock = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
function ago(iso) {
  const min = Math.floor((Date.now() - Date.parse(iso)) / 60000);
  if (min < 1) return 'Just now';
  if (min < 60) return `${min} min ago`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return hours === 1 ? '1 hour ago' : `${hours} hours ago`;
  return new Date(iso).toLocaleDateString();
}

function km(a, b) {
  const R = 6371, d = Math.PI / 180;
  const dLat = (b.lat - a.lat) * d, dLng = (b.lng - a.lng) * d;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * d) * Math.cos(b.lat * d) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

const levelOf = name => (LEVELS[name] ? name : 'Watch');
const area = () => state.forecast?.area || DEFAULT_AREA;
const areaShort = () => area().name.split(',')[0];
const here = () => where.pos || area().center;
const latLng = p => [p.lat, p.lng];
const directions = p => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(p.mapsQuery || `${p.lat},${p.lng}`)}`;

function showError(id, message) {
  $(id).textContent = message;
  $(id).hidden = false;
}
function setOffline(offline) {
  $('offline').hidden = !offline;
}

// ---------- Home ----------

function renderHome() {
  const f = state.forecast;
  if (!f) return;
  const level = levelOf(f.level);
  const home = $('v-home');

  home.style.setProperty('--lv', `var(${LEVELS[level].v})`);
  home.style.setProperty('--lvbg', LEVELS[level].bg);
  $('updated').textContent = `${f.area.name} · Updated ${clock.format(new Date(f.updatedAt))}`;
  $('label').textContent = f.label;
  $('label').hidden = false;
  $('title').textContent = f.title;
  $('message').textContent = f.message;

  $('steps').innerHTML = f.steps.map(step => `<li>${esc(step)}</li>`).join('');
  $('homeActions').innerHTML = HOME_ACTIONS[level]
    .map(([text, go, style]) => `<button type="button" class="btn${style ? ' ' + style : ''}" data-go="${go}">${text}</button>`)
    .join('');

  $('band').style.height = `${Math.min(f.expected.depthM / 1.5, 1) * 100}%`;
  $('wl').textContent = f.expected.text;

  renderRiver(f.river);

  $('alerts').innerHTML = f.alerts.map(a => `<li class="alert"><time class="cap" datetime="${esc(a.at)}">${clock.format(new Date(a.at))}</time><p><span class="dot" style="--x:var(${LEVELS[levelOf(a.level)].v})"></span>${esc(a.message)}</p></li>`).join('');

  for (const b of $('sim').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.s === f.scenario));
}

function renderRiver({ readings, forecast, dangerLevel }) {
  const now = readings.at(-1).level;
  const change = now - readings.at(-4).level; // compared with 3 hours ago
  const hours = forecast.findIndex(r => r.level >= dangerLevel);

  $('rnow').textContent = `${now.toFixed(1)} m`;
  $('rtrend').textContent = change > 0.05 ? '↑ Rising' : change < -0.05 ? '↓ Falling' : '→ Steady';
  $('rbar').style.width = `${Math.min(now / dangerLevel, 1) * 100}%`;
  $('rmax').textContent = `Overflows at ${dangerLevel.toFixed(1)} m`;
  $('rtext').textContent =
    now >= dangerLevel ? 'The river is overflowing.' :
    hours > 0 ? `It may overflow in about ${hours} ${hours === 1 ? 'hour' : 'hours'}.` :
    'It is not expected to overflow in the next 6 hours.';
}

// ---------- Your location ----------

function locate({ center = false } = {}) {
  if (!navigator.geolocation) {
    where.status = 'unsupported';
    updateLocation();
    return;
  }
  where.status = 'finding';
  updateLocation();
  navigator.geolocation.getCurrentPosition(p => {
    where.pos = { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy };
    where.status = 'on';
    updateLocation();
    if (center && map) map.flyTo(latLng(where.pos), 16);
  }, err => {
    where.status = err.code === 1 ? 'denied' : 'error';
    updateLocation();
  }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 });
}

// The line shown on the Report page and in the SOS box
function locationText() {
  const fallback = `so we'll use ${areaShort()}`;
  switch (where.status) {
    case 'on': return 'Using your current location.';
    case 'finding': return 'Finding your location…';
    case 'denied': return `Location is blocked in your browser, ${fallback}.`;
    case 'error': return `We couldn't find your location, ${fallback}.`;
    case 'unsupported': return `Your browser can't share its location, ${fallback}.`;
    default: return `Location is off, ${fallback}.`;
  }
}

// The line shown under the map buttons
function mapLocationText() {
  switch (where.status) {
    case 'on': {
      const d = km(where.pos, area().center);
      return d < 2 ? `You are in ${areaShort()}.` : `You are ${d < 10 ? d.toFixed(1) : Math.round(d)} km from ${areaShort()}.`;
    }
    case 'finding': return 'Finding your location…';
    case 'denied': return 'Location is blocked. To turn it on, allow location for this site in your browser settings.';
    case 'error': return "We couldn't find your location. Try again.";
    case 'unsupported': return "Your browser can't share its location.";
    default: return 'Location is off.';
  }
}

function updateLocation() {
  const text = locationText();
  for (const el of $$('.loctext')) el.textContent = text;
  for (const b of $$('.uselocation')) b.hidden = where.status === 'on' || where.status === 'finding';
  $('maploc').textContent = mapLocationText();
  $('findMe').disabled = where.status === 'finding';
  renderShelters();
  drawMe();
}

// ---------- Map ----------

function renderReports() {
  const list = state.reports;
  const mine = myReports();
  $('rcount').textContent = `Flood reports (${list.length})`;
  $('rlist').innerHTML = list.map(r => {
    const d = DEPTH[r.depth] || DEPTH.ankle;
    const own = Boolean(mine[r.id]);
    return `<li class="rrow"><button type="button" class="rbtn" data-r="${esc(r.id)}"><span class="m"><span class="dot" style="--x:var(${d.x})"></span>${d.t}</span>${r.trapped ? ' · <span class="full">needs rescue</span>' : ''}${own ? ' · <span class="cap">your report</span>' : ''}${r.note ? `<span class="blk">${esc(r.note)}</span>` : ''}<span class="cap blk">${ago(r.createdAt)}${r.photoUrl ? ' · has a photo' : ''}</span></button>${own ? `<button type="button" class="linkbtn" data-remove="${esc(r.id)}">Remove</button>` : ''}</li>`;
  }).join('') || '<li class="cap">No flood reports right now.</li>';
}

function initMap() {
  if (map) return;
  if (!window.L) {
    $('mapnote').hidden = false;
    return;
  }
  map = L.map('mapbox').setView(latLng(area().center), 15);
  const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
  tiles.on('tileerror', () => { $('mapnote').hidden = false; });
  layers = { zone: L.layerGroup(), reports: L.layerGroup(), shelters: L.layerGroup(), me: L.layerGroup(), sos: L.layerGroup() };
  for (const group of Object.values(layers)) group.addTo(map);
  drawMap();
  if (where.status === 'off') locate();
}

function reportPopup(r) {
  const d = DEPTH[r.depth] || DEPTH.ankle;
  return `<strong>${d.t}</strong> (${d.s})`
    + (r.trapped ? '<br><strong style="color:var(--danger)">Someone needs rescue</strong>' : '')
    + (r.note ? `<br>${esc(r.note)}` : '')
    + (r.photoUrl ? `<img src="${esc(r.photoUrl)}" alt="Photo of the flood">` : '')
    + `<br><span class="cap">${ago(r.createdAt)}</span>`
    + (myReports()[r.id] ? `<br><button type="button" class="linkbtn" data-remove="${esc(r.id)}">Remove my report</button>` : '');
}

async function removeReport(id) {
  const token = myReports()[id];
  if (!token || !confirm('Remove your flood report from the map?')) return;
  try {
    await api.removeReport(id, token);
  } catch (err) {
    if (err.status !== 404) {
      showError('maperr', err.status ? err.message : "Your report wasn't removed. Check your internet and try again.");
      return;
    }
  }
  const all = myReports();
  delete all[id];
  save(KEYS.reports, all);
  $('maperr').hidden = true;
  map?.closePopup();
  await refresh('reports', 'forecast');
}

function drawMap() {
  if (!map) return;
  for (const group of Object.values(layers)) group.clearLayers();
  reportMarkers.clear();

  const f = state.forecast;
  const zoneColor = f && LEVELS[levelOf(f.level)].zone;
  if (f?.floodZoneRadiusM && zoneColor) {
    L.circle(latLng(f.area.center), { radius: f.floodZoneRadiusM, color: zoneColor, weight: 2, dashArray: '6 6', fillColor: zoneColor, fillOpacity: 0.12 })
      .bindTooltip('Area likely to flood in the next 6 hours').addTo(layers.zone);
  }

  for (const r of state.reports) {
    const d = DEPTH[r.depth] || DEPTH.ankle;
    const marker = L.circleMarker([r.lat, r.lng], { radius: d.r, color: r.trapped ? MAP.ring : '#FFFFFF', weight: r.trapped ? 3 : 2, fillColor: d.c, fillOpacity: 1 })
      .bindPopup(reportPopup(r))
      .addTo(layers.reports);
    reportMarkers.set(r.id, marker);
  }

  for (const s of state.shelters) {
    L.circleMarker(latLng(s), { radius: 9, color: '#FFFFFF', weight: 2, fillColor: MAP.shelter, fillOpacity: 1 })
      .bindTooltip(`Shelter: ${esc(s.name)}`, { permanent: true, direction: 'top', offset: [0, -10] })
      .bindPopup(`<strong>${esc(s.name)}</strong><br>${esc(s.address)}<br>${s.capacity - s.occupied} places left<br><a href="${directions(s)}" target="_blank" rel="noopener">Directions</a>`)
      .addTo(layers.shelters);
  }

  drawMe();
  drawSos();
}

// How far the rescue boat has travelled (0 = start, 1 = with the person), from the step and its timing
function boatProgress(s, now = Date.now()) {
  const start = Date.parse(s.stepStartedAt), end = Date.parse(s.stepEndsAt);
  const f = end > start ? Math.min(Math.max((now - start) / (end - start), 0), 1) : 1;
  switch (s.status) {
    case 'received': return 0;
    case 'on_the_way': return 0.85 * f;
    case 'nearby': return 0.85 + 0.12 * f;
    case 'searching': return 0.97;
    default: return 1;
  }
}
function boatPosition(s) {
  const from = s.boat?.from || s, p = boatProgress(s);
  return { lat: from.lat + (s.lat - from.lat) * p, lng: from.lng + (s.lng - from.lng) * p };
}
const etaMinutes = s => Math.max(2, Math.ceil(DEMO_TRIP_MINUTES * (1 - boatProgress(s))));

// Flashing SOS markers, and a rescue boat moving towards each one
function drawSos() {
  if (!map) return;
  layers.sos.clearLayers();
  boatMarkers.clear();
  const mineId = mySos()?.id;
  for (const s of state.sosList) {
    const mine = s.id === mineId;
    L.marker(latLng(s), { icon: L.divIcon({ className: '', html: '<span class="sosping"></span>', iconSize: [18, 18] }), zIndexOffset: 1000, keyboard: false })
      .bindTooltip(mine ? 'Your SOS' : 'SOS: someone needs rescue', { direction: 'top', offset: [0, -12], permanent: mine })
      .addTo(layers.sos);
    if (!s.boat) continue;
    const pos = boatPosition(s);
    const line = L.polyline([latLng(pos), latLng(s)], { color: MAP.you, weight: 2, dashArray: '4 6', interactive: false }).addTo(layers.sos);
    const boat = L.marker(latLng(pos), { icon: L.divIcon({ className: '', html: '<span class="boat" aria-hidden="true">🚤</span>', iconSize: [30, 30] }), zIndexOffset: 1100, keyboard: false })
      .bindTooltip(`Rescue boat from ${esc(s.boat.base)}`)
      .addTo(layers.sos);
    boatMarkers.set(s.id, { s, boat, line });
  }
}

// Runs every second: moves the boats and counts down the minutes
function tick() {
  for (const { s, boat, line } of boatMarkers.values()) {
    const pos = latLng(boatPosition(s));
    boat.setLatLng(pos);
    line.setLatLngs([pos, latLng(s)]);
  }
  if (state.sos?.status === 'on_the_way' && $('soseta')) $('soseta').textContent = etaMinutes(state.sos);
}

// The blue dot for your location, with a light circle showing how accurate it is
function drawMe() {
  if (!map) return;
  layers.me.clearLayers();
  if (!where.pos) return;
  if (where.pos.accuracy <= 1500) {
    L.circle(latLng(where.pos), { radius: where.pos.accuracy, color: MAP.you, weight: 1, fillColor: MAP.you, fillOpacity: 0.1, interactive: false }).addTo(layers.me);
  }
  L.circleMarker(latLng(where.pos), { radius: 8, color: '#FFFFFF', weight: 3, fillColor: MAP.you, fillOpacity: 1 })
    .bindTooltip('You', { permanent: true, direction: 'right', offset: [10, 0] })
    .addTo(layers.me);
}

// ---------- Report ----------

function renderDepths() {
  $('depths').innerHTML = Object.entries(DEPTH).map(([key, d]) => `<label><input type="radio" name="depth" value="${key}" id="dp-${key}"><span class="wbar"><i style="height:${d.h}%;--x:var(${d.x})"></i></span><span class="m">${d.t}</span><span class="cap">${d.s}</span></label>`).join('');
}

function setPhotoPreview(file) {
  if (photoPreview) URL.revokeObjectURL(photoPreview);
  photoPreview = file ? URL.createObjectURL(file) : null;
  $('ppv').hidden = !photoPreview;
  if (photoPreview) $('ppv').src = photoPreview;
}

// Without your location, spread reports a little around the area centre so they don't sit on one spot.
function reportPosition() {
  if (where.pos) return { lat: where.pos.lat, lng: where.pos.lng };
  const c = area().center;
  return { lat: c.lat + (Math.random() - 0.5) * 0.003, lng: c.lng + (Math.random() - 0.5) * 0.003 };
}

async function submitReport(e) {
  e.preventDefault();
  const depth = document.querySelector('input[name=depth]:checked');
  if (!depth) return showError('rerr', 'Choose how deep the water is.');
  const photo = $('photo').files[0];
  if (photo && photo.size > MAX_PHOTO_BYTES) return showError('rerr', 'The photo is too big. Choose one under 5 MB.');

  const p = reportPosition();
  const form = new FormData();
  form.append('depth', depth.value);
  form.append('note', $('note').value);
  form.append('trapped', String($('trapped').checked));
  form.append('lat', p.lat);
  form.append('lng', p.lng);
  if (photo) form.append('photo', photo);

  const button = $('rsubmit');
  button.disabled = true;
  button.textContent = 'Sending…';
  $('rerr').hidden = true;
  try {
    const report = await api.createReport(form);
    saveMyReport(report.id, report.token);
    $('rform').reset();
    setPhotoPreview(null);
    $('rform').hidden = true;
    $('rdone').hidden = false;
    await refresh('reports', 'forecast');
  } catch (err) {
    showError('rerr', err.status ? err.message : "Your report wasn't sent. Check your internet and try again.");
  } finally {
    button.disabled = false;
    button.textContent = 'Send report';
  }
}

// ---------- Emergency ----------

function renderShelters() {
  if (!state.shelters.length) return;
  const from = here();
  $('shelterfrom').textContent = where.pos
    ? 'Closest to you first.'
    : `Closest to ${areaShort()} first. Turn on your location to see the distance from you.`;
  const list = state.shelters.map(s => ({ ...s, km: km(from, s) })).sort((a, b) => a.km - b.km);
  $('slist').innerHTML = list.map(s => {
    const left = s.capacity - s.occupied, full = s.occupied / s.capacity > 0.9;
    const places = full ? `<p class="full">Almost full: ${left} places left</p>` : `<p class="cap">${left} places left</p>`;
    return `<li class="shel"><div><p class="m">${esc(s.name)}</p><p class="cap">${esc(s.address)}</p>${places}<p class="cap">${s.facilities.map(esc).join(' · ')}</p></div><p class="dist">${s.km.toFixed(1)} km</p><div class="actions"><a class="btn" href="${directions(s)}" target="_blank" rel="noopener">Directions</a><button type="button" class="btn sec" data-show="${s.lat},${s.lng}">See on map</button></div></li>`;
  }).join('');
}

function renderSOS() {
  const box = $('sosbox'), sos = state.sos;
  shownSos = sos ? `${sos.id}:${sos.status}:${sos.stepStartedAt}` : '';
  $('sosband').classList.toggle('sent', !!sos);
  if (!sos) {
    box.innerHTML = '<div style="--c:1/8"><h2>Trapped or in danger?</h2><p>Press Send SOS. The rescue team will get your location and come to you.</p></div><div class="actions" style="--c:9/13;--t:1/9"><button type="button" class="btn white" id="sosbtn">Send SOS</button><a class="btn ghost" href="tel:999">Call 999</a></div>';
    return;
  }

  const base = esc(sos.boat?.base || 'the rescue base');
  const tips = '<p class="m">While you wait:</p><ul><li>Go to the highest floor or the roof.</li><li>Switch off the main power if it is safe.</li><li>Keep your phone on.</li></ul>';
  const views = {
    received: ['SOS received', 'The rescue team has your location. A boat is being sent now.', tips],
    on_the_way: ['Help is on the way', `A rescue boat is coming from ${base}. About <span id="soseta">${etaMinutes(sos)}</span> minutes away.`, tips],
    nearby: ['The boat is nearby', 'It is less than 2 minutes away. Wave a light or cloth so the crew can see you.', ''],
    searching: ['The crew is looking for you', 'Wave a light or cloth, or shout, so they can find you.', ''],
    arrived: ['Has the boat reached you?', 'The crew should be with you now.', ''],
    safe: ['You are safe', 'Glad you are OK. Your SOS is now closed.', '']
  };
  const [title, text, extra] = views[sos.status] || views.received;
  const step = SOS_STEP_INDEX[sos.status] ?? 0;
  const progress = `<ol class="sossteps" aria-label="Rescue progress">${SOS_STEPS.map((label, i) => `<li class="${i < step ? 'step-done' : i === step ? 'step-now' : ''}">${label}</li>`).join('')}</ol>`;
  const buttons =
    sos.status === 'arrived' ? `<button type="button" class="btn white" data-answer="safe">Yes, I'm safe</button><button type="button" class="btn ghost" data-answer="not_yet">Not yet</button>` :
    sos.status === 'safe' ? '<button type="button" class="btn white" id="sosclose">Close</button>' :
    `<button type="button" class="btn white" id="soswatch">Watch the boat on the map</button><button type="button" class="btn ghost" id="sosoff">I'm safe now. Cancel SOS</button>`;
  const people = sos.people === '1' ? '1 person' : `${esc(sos.people)} people`;

  box.innerHTML = `<div style="--c:1/8">${progress}<h2>${title}</h2><p>${text}</p>${extra}<p class="cap">SOS sent at ${clock.format(new Date(sos.createdAt))} for ${people}.</p></div><div class="actions" style="--c:9/13;--t:1/9">${buttons}</div>`;
}

function openSos() {
  $('soserr').hidden = true;
  if (where.status !== 'on') locate();
  const dialog = $('sosdlg');
  if (dialog.showModal) dialog.showModal(); else sendSos();
}

async function sendSos() {
  const button = $('sossend');
  button.disabled = true;
  $('soserr').hidden = true;
  try {
    const p = here();
    const { token, ...sos } = await api.createSos({ people: $('ppl').value, vulnerable: $('vuln').checked, lat: p.lat, lng: p.lng });
    save(KEYS.sos, { id: sos.id, token });
    state.sos = sos;
    $('sosdlg').close();
    renderSOS();
    window.scrollTo(0, 0);
  } catch (err) {
    showError('soserr', err.status ? err.message : "The SOS wasn't sent. Call 999 now.");
  } finally {
    button.disabled = false;
  }
}

async function answerSos(answer) {
  const mine = mySos();
  try {
    state.sos = await api.answerSos(mine.id, mine.token, answer);
    renderSOS();
  } catch {
    await refresh('sos');
  }
}

async function cancelSos() {
  const mine = mySos();
  try { await api.cancelSos(mine.id, mine.token); } catch { /* already closed or gone */ }
  closeSos();
}

function closeSos() {
  state.sos = null;
  save(KEYS.sos, null);
  renderSOS();
  refresh('sos');
}

// Load the SOS this browser sent, if there is one
async function loadMySos() {
  const mine = mySos();
  if (!mine) { state.sos = null; return; }
  try {
    const sos = await api.getSos(mine.id);
    state.sos = sos.status === 'cancelled' ? null : sos;
  } catch (err) {
    if (err.status !== 404) throw err;
    state.sos = null;
  }
  if (!state.sos) save(KEYS.sos, null);
}

function renderChecklist() {
  $('glist').innerHTML = CHECKLIST.map((item, i) => `<li><label class="ck"><input type="checkbox" id="g${i}" data-g="${i}"${state.checks[i] ? ' checked' : ''}>${item}</label></li>`).join('');
  updateChecklist();
}
function updateChecklist() {
  const done = CHECKLIST.filter((_, i) => state.checks[i]).length;
  $('gbar').style.width = `${done / CHECKLIST.length * 100}%`;
  $('gtxt').textContent = done === CHECKLIST.length ? 'All packed. Well done!' : `${done} of ${CHECKLIST.length} packed`;
}

// ---------- Neighbours ----------

function aidStatus(p, helped) {
  const me = helped.has(p.id);
  if (p.kind === 'need') return me ? '✓ You are helping' : `✓ ${esc(capitalise(p.matchedWith))} is helping`;
  return me ? '✓ You asked for this' : `✓ Given to ${esc(capitalise(p.matchedWith))}`;
}

function renderAid() {
  for (const b of $('afilter').children) b.setAttribute('aria-pressed', String(b.dataset.f === state.filter));
  const mine = new Set(load(KEYS.posts, []));
  const helped = new Set(load(KEYS.helped, []));
  const list = state.aid.filter(p => state.filter === 'all' || p.kind === state.filter);

  $('alist').innerHTML = list.map(p => {
    const need = p.kind === 'need';
    const action =
      p.status === 'matched' ? `<p class="ok">${aidStatus(p, helped)}</p>` :
      mine.has(p.id) ? '<p class="cap">Your post</p>' :
      `<button type="button" class="btn sec" data-help="${esc(p.id)}">${need ? 'I can help' : 'I need this'}</button>`;
    const m = need && p.status === 'open' ? p.suggestedMatch : null;
    const match = m
      ? `<div class="match" style="--c:5/13;--t:5/9"><p><span class="m">${esc(m.name)} can help:</span> ${esc(m.text)}</p><div class="actions"><button type="button" class="btn" data-connect="${esc(p.id)}" data-offer="${esc(m.id)}">Ask ${esc(m.name)} to help</button></div></div>`
      : '';
    return `<li class="sub arow"><p class="m" style="--c:1/3;--t:1/3;color:var(${need ? '--danger' : '--safe'})">${need ? 'Needs help' : 'Can help'}</p><p class="cap" style="--c:3/5;--t:3/5;padding-top:2px">${esc(p.type)}</p><div style="--c:5/10;--t:5/9"><p>${esc(p.text)}</p><p class="cap">${esc(p.name)} · ${esc(p.place)} · ${ago(p.createdAt)}</p></div><div class="act" style="--c:10/13;--t:5/9">${action}</div>${match}</li>`;
  }).join('') || '<li class="cap" style="padding-block:24px">Nothing here yet.</li>';
}

async function aidAction(call) {
  $('aerr').hidden = true;
  try {
    await call();
  } catch (err) {
    showError('aerr', err.status ? err.message : "That didn't work. Check your internet and try again.");
  }
  await refresh('aid');
}

function respond(id) {
  const name = $('aname').value.trim() || load(KEYS.name, '');
  return aidAction(async () => {
    await api.respondAid(id, name);
    remember(KEYS.helped, id);
  });
}

async function submitAid(e) {
  e.preventDefault();
  const data = {
    kind: document.querySelector('input[name=akind]:checked').value,
    type: $('atype').value,
    name: $('aname').value.trim(),
    place: $('aplace').value.trim(),
    text: $('atext').value.trim()
  };
  if (!data.text) return showError('aerr', 'Write a few words in Details.');

  $('asubmit').disabled = true;
  $('aerr').hidden = true;
  try {
    const post = await api.createAid(data);
    remember(KEYS.posts, post.id);
    if (data.name) save(KEYS.name, data.name);
    $('atext').value = '';
    state.filter = 'all';
    await refresh('aid');
  } catch (err) {
    showError('aerr', err.status ? err.message : "Your post wasn't sent. Check your internet and try again.");
  } finally {
    $('asubmit').disabled = false;
  }
}

// ---------- Loading data and live updates ----------

const loaders = {
  forecast: async () => { state.forecast = await api.forecast(); renderHome(); drawMap(); },
  reports: async () => { state.reports = await api.reports(); renderReports(); drawMap(); },
  shelters: async () => { state.shelters = await api.shelters(); renderShelters(); drawMap(); },
  aid: async () => { state.aid = await api.aid(); renderAid(); },
  sos: async () => {
    const [list] = await Promise.all([api.listSos(), loadMySos()]);
    state.sosList = list;
    const now = state.sos ? `${state.sos.id}:${state.sos.status}:${state.sos.stepStartedAt}` : '';
    if (now !== shownSos) renderSOS();
    drawSos();
  }
};

async function refresh(...kinds) {
  try {
    await Promise.all(kinds.map(kind => loaders[kind]()));
    setOffline(false);
  } catch (err) {
    console.error(err);
    setOffline(true);
  }
}

// The server announces changes over Server-Sent Events, so every open page stays current.
function listen() {
  const events = new EventSource('/api/events');
  let lost = false;
  events.addEventListener('open', () => {
    setOffline(false);
    if (lost) refresh('forecast', 'reports', 'shelters', 'aid', 'sos');
    lost = false;
  });
  events.addEventListener('error', () => { lost = true; setOffline(true); });
  for (const kind of ['forecast', 'reports', 'aid', 'sos']) events.addEventListener(kind, () => refresh(kind));
}

async function switchScenario(scenario) {
  try {
    await api.setSimulation(scenario);
    await refresh('forecast', 'reports');
  } catch {
    setOffline(true);
  }
}

// ---------- Navigation ----------

// Go to a page, optionally to a part of it: "emergency:shelters", or "emergency:sos" to open the SOS box
function go(target) {
  const [view, part] = target.split(':');
  if (part === 'sos') pendingSos = true;
  else if (part) pendingScroll = part;
  if (location.hash === '#' + view) route(); else location.hash = view;
}

function route() {
  let view = location.hash.slice(1);
  view = OLD_NAMES[view] || view;
  if (!VIEWS.includes(view)) view = 'home';
  for (const id of VIEWS) $('v-' + id).classList.toggle('on', id === view);
  for (const a of $('nav').children) a.setAttribute('aria-current', a.getAttribute('href') === '#' + view ? 'page' : 'false');

  if (pendingScroll) $(pendingScroll)?.scrollIntoView();
  else window.scrollTo(0, 0);
  pendingScroll = null;

  if (pendingSos) {
    pendingSos = false;
    if (!state.sos) openSos();
  }

  if (view === 'map') {
    initMap();
    setTimeout(() => {
      if (!map) return;
      map.invalidateSize();
      if (pendingFocus) map.setView(pendingFocus.at, pendingFocus.zoom);
      pendingFocus = null;
    }, 60);
  }
}

// ---------- Events ----------

document.addEventListener('click', e => {
  const t = e.target.closest('button');
  if (!t) return;
  const d = t.dataset;

  if (d.go) return go(d.go);
  if (d.s) return switchScenario(d.s);
  if (d.r) {
    const r = state.reports.find(x => x.id === d.r);
    if (r && map) {
      map.flyTo([r.lat, r.lng], 17);
      map.once('moveend', () => reportMarkers.get(r.id)?.openPopup());
    }
    return;
  }
  if (d.show) {
    pendingFocus = { at: d.show.split(',').map(Number), zoom: 17 };
    return go('map');
  }
  if (d.remove) return removeReport(d.remove);
  if (d.answer) return answerSos(d.answer);
  if (d.connect) return aidAction(() => api.connectAid(d.connect, d.offer));
  if (d.help) return respond(d.help);
  if (d.f) {
    state.filter = d.f;
    renderAid();
    return;
  }
  if (t.classList.contains('uselocation')) return locate();

  switch (t.id) {
    case 'sosbtn': openSos(); break;
    case 'sossend': sendSos(); break;
    case 'soscancel': $('sosdlg').close(); break;
    case 'sosoff': cancelSos(); break;
    case 'sosclose': closeSos(); break;
    case 'soswatch':
      if (state.sos) pendingFocus = { at: latLng(state.sos), zoom: 16 };
      go('map');
      break;
    case 'findMe': locate({ center: true }); break;
    case 'findArea': if (map) map.flyTo(latLng(area().center), 15); break;
    case 'again': $('rdone').hidden = true; $('rform').hidden = false; break;
  }
});

document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.g !== undefined) {
    state.checks[t.dataset.g] = t.checked;
    save(KEYS.checks, state.checks);
    updateChecklist();
  } else if (t.id === 'photo') {
    setPhotoPreview(t.files[0]);
  }
});

$('rform').addEventListener('submit', submitReport);
$('aform').addEventListener('submit', submitAid);
addEventListener('hashchange', route);

// ---------- Start ----------

async function start() {
  state.checks = load(KEYS.checks, {});
  $('aname').value = load(KEYS.name, '');
  renderDepths();
  renderChecklist();
  renderSOS();
  updateLocation();
  route();

  await refresh('forecast', 'reports', 'shelters', 'aid', 'sos');
  listen();

  // If this browser already allows location for the site, use it straight away without asking.
  navigator.permissions?.query({ name: 'geolocation' })
    .then(p => { if (p.state === 'granted' && where.status === 'off') locate(); })
    .catch(() => {});

  // Keep "5 min ago" times and the forecast fresh.
  setInterval(() => { renderReports(); renderAid(); }, 60000);
  setInterval(tick, 1000);
  setInterval(() => refresh('forecast'), 120000);
}

start();
