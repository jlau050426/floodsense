const router = require('express').Router();
const store = require('../data/store');
const { buildForecast } = require('../services/forecast');

// GET /api/forecast: the flood forecast for the pilot area
router.get('/', async (req, res) => {
  const [simulation, reports] = await Promise.all([store.getSimulation(), store.listReports()]);
  res.json(buildForecast(simulation, reports));
});

module.exports = router;
