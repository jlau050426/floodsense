const router = require('express').Router();
const store = require('../data/store');

// GET /api/shelters: evacuation shelters with capacity
router.get('/', async (req, res) => {
  res.json(await store.listShelters());
});

module.exports = router;
