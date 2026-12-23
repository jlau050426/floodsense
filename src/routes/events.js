const router = require('express').Router();
const { subscribe } = require('../services/events');

// GET /api/events: a Server-Sent Events stream of change notifications
router.get('/', subscribe);

module.exports = router;
