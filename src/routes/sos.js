const router = require('express').Router();
const store = require('../data/store');
const rescue = require('../services/rescue');
const { isCoordinate } = require('../utils/validate');
const { sameToken } = require('../utils/token');
const HttpError = require('../utils/httpError');

const PEOPLE = ['1', '2', '3', '4', '5 or more'];

// Only the person who sent an SOS (they hold its secret key) can answer or cancel it.
async function ownSos(req) {
  const found = await store.getSosWithToken(req.params.id);
  if (!found) throw new HttpError(404, 'This SOS request was not found.');
  if (!sameToken(req.get('X-SOS-Token'), found.token)) throw new HttpError(403, 'Only the person who sent this SOS can change it.');
  return found.sos;
}

// GET /api/sos: SOS requests still waiting for rescue, for the map
router.get('/', async (req, res) => {
  const list = await store.listActiveSos();
  res.json(list.map(({ id, lat, lng, status, stepStartedAt, stepEndsAt, boat }) => ({ id, lat, lng, status, stepStartedAt, stepEndsAt, boat })));
});

// POST /api/sos: ask for rescue. The response includes a secret "token" for the X-SOS-Token header.
router.post('/', async (req, res) => {
  const { people, vulnerable, lat, lng } = req.body ?? {};

  if (!PEOPLE.includes(String(people))) throw new HttpError(400, 'Say how many people are with you.');
  if (!isCoordinate(lat, lng)) throw new HttpError(400, 'Your location is missing.');

  const { sos, token } = await store.addSos({ people: String(people), vulnerable: vulnerable === true, lat, lng });
  console.log(`SOS ${sos.id}: ${sos.people} people at ${lat}, ${lng}`);
  const started = await rescue.start(sos.id);
  res.status(201).json({ ...started, token });
});

// GET /api/sos/:id: the status of an SOS request
router.get('/:id', async (req, res) => {
  const sos = await store.getSos(req.params.id);
  if (!sos) throw new HttpError(404, 'This SOS request was not found.');
  res.json(sos);
});

// POST /api/sos/:id/answer: answer "Has the boat reached you?" with { "answer": "safe" } or { "answer": "not_yet" }
router.post('/:id/answer', async (req, res) => {
  const sos = await ownSos(req);
  const answer = req.body?.answer;
  if (!['safe', 'not_yet'].includes(answer)) throw new HttpError(400, 'Answer "safe" or "not_yet".');
  if (sos.status !== 'arrived') throw new HttpError(409, 'The boat has not reached you yet.');

  res.json(answer === 'safe' ? await rescue.finish(sos.id, 'safe') : await rescue.searchAgain(sos.id));
});

// DELETE /api/sos/:id: cancel an SOS request
router.delete('/:id', async (req, res) => {
  const sos = await ownSos(req);
  if (sos.status === 'safe' || sos.status === 'cancelled') return res.json(sos);
  res.json(await rescue.finish(sos.id, 'cancelled'));
});

module.exports = router;
