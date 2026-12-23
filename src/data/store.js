// In-memory data store.
//
// No database is connected yet, so everything lives in the `db` object below and is lost
// when the server restarts. Every function is async and returns plain objects, the same
// way a database call would. To connect a real database (MongoDB, PostgreSQL, ...),
// keep these function names and replace their bodies with queries. The routes won't change.

const { randomUUID } = require('crypto');
const seed = require('./seed');
const { newToken } = require('../utils/token');
const { ORDER } = require('./scenarios');

const minutesBefore = (time, minutes) => new Date(time - minutes * 60000).toISOString();
const startedAt = Date.now();

const db = {
  simulation: { scenario: 'warning', since: startedAt },
  reports: [],
  aid: seed.AID.map(({ minutesAgo, ...post }) => ({
    matchedWith: null,
    ...post,
    createdAt: minutesBefore(startedAt, minutesAgo)
  })),
  sos: new Map()
};

const newest = (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt);
// Secret keys stay in the store; lists and lookups never return them.
const withoutToken = ({ token, ...rest }) => rest;

// Simulation

async function getSimulation() {
  return { ...db.simulation };
}

async function setSimulation(scenario) {
  db.simulation = { scenario, since: Date.now() };
  return getSimulation();
}

// Flood reports: residents' reports plus the simulator's reports for the current scenario

async function listReports() {
  const { scenario, since } = db.simulation;
  const level = ORDER.indexOf(scenario);
  const simulated = seed.REPORTS
    .filter(r => ORDER.indexOf(r.from) <= level)
    .map(({ minutesAgo, from, ...r }) => ({ ...r, photoUrl: null, createdAt: minutesBefore(since, minutesAgo) }));
  return [...db.reports.map(withoutToken), ...simulated].sort(newest);
}

// Returns the new report and its secret key. Only the sender gets the key.
async function addReport(data) {
  const report = { id: randomUUID(), ...data, token: newToken(), createdAt: new Date().toISOString() };
  db.reports.push(report);
  return { report: withoutToken(report), token: report.token };
}

// Returns the report and its key, so the route can check the key before removing it
async function getReportWithToken(id) {
  const report = db.reports.find(r => r.id === id);
  return report ? { report: withoutToken(report), token: report.token } : null;
}

async function removeReport(id) {
  const index = db.reports.findIndex(r => r.id === id);
  if (index === -1) return null;
  const [removed] = db.reports.splice(index, 1);
  return withoutToken(removed);
}

// Shelters

async function listShelters() {
  return seed.SHELTERS.map(s => ({ ...s, facilities: [...s.facilities] }));
}

// Aid board

async function listAid() {
  return db.aid.map(post => ({ ...post })).sort(newest);
}

async function getAid(id) {
  const post = db.aid.find(p => p.id === id);
  return post ? { ...post } : null;
}

async function addAid(data) {
  const post = { id: randomUUID(), ...data, status: 'open', matchedWith: null, createdAt: new Date().toISOString() };
  db.aid.push(post);
  return { ...post };
}

async function updateAid(id, changes) {
  const post = db.aid.find(p => p.id === id);
  if (!post) return null;
  Object.assign(post, changes);
  return { ...post };
}

// SOS requests

const ACTIVE = ['received', 'on_the_way', 'nearby', 'searching', 'arrived'];

// Returns the new SOS and its secret key. Only the sender gets the key.
async function addSos(data) {
  const sos = { id: randomUUID(), ...data, status: 'received', token: newToken(), createdAt: new Date().toISOString() };
  db.sos.set(sos.id, sos);
  return { sos: withoutToken(sos), token: sos.token };
}

async function getSos(id) {
  const sos = db.sos.get(id);
  return sos ? withoutToken(sos) : null;
}

async function getSosWithToken(id) {
  const sos = db.sos.get(id);
  return sos ? { sos: withoutToken(sos), token: sos.token } : null;
}

// SOS requests still waiting for rescue, for the map
async function listActiveSos() {
  return [...db.sos.values()].filter(s => ACTIVE.includes(s.status)).map(withoutToken);
}

async function updateSos(id, changes) {
  const sos = db.sos.get(id);
  if (!sos) return null;
  Object.assign(sos, changes);
  return withoutToken(sos);
}

module.exports = {
  getSimulation, setSimulation,
  listReports, addReport, getReportWithToken, removeReport,
  listShelters,
  listAid, getAid, addAid, updateAid,
  addSos, getSos, getSosWithToken, listActiveSos, updateSos
};
