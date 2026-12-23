const router = require('express').Router();
const store = require('../data/store');
const { ORDER } = require('../data/scenarios');
const { broadcast } = require('../services/events');
const HttpError = require('../utils/httpError');

// GET /api/simulation: the sensor simulator's current scenario
router.get('/', async (req, res) => {
  res.json(await store.getSimulation());
});

// PUT /api/simulation: switch scenario (calm, rain, warning or flood). Every open page updates.
router.put('/', async (req, res) => {
  const scenario = req.body?.scenario;
  if (!ORDER.includes(scenario)) throw new HttpError(400, `Scenario must be one of: ${ORDER.join(', ')}.`);

  const simulation = await store.setSimulation(scenario);
  broadcast('forecast', 'reports');
  res.json(simulation);
});

module.exports = router;
