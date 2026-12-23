const fs = require('fs');
const path = require('path');
const router = require('express').Router();
const store = require('../data/store');
const { upload, UPLOAD_DIR } = require('../middleware/upload');
const { broadcast } = require('../services/events');
const { cleanText, isCoordinate } = require('../utils/validate');
const { sameToken } = require('../utils/token');
const HttpError = require('../utils/httpError');

const DEPTHS = ['ankle', 'knee', 'waist', 'above'];

// GET /api/reports: all flood reports, newest first
router.get('/', async (req, res) => {
  res.json(await store.listReports());
});

// POST /api/reports: a new flood report (multipart form, with an optional "photo" file).
// The response includes a secret "token": send it back in the X-Report-Token header to remove the report.
router.post('/', upload.single('photo'), async (req, res) => {
  const body = req.body ?? {};
  const lat = Number(body.lat);
  const lng = Number(body.lng);

  const problem =
    !DEPTHS.includes(body.depth) ? 'Choose how deep the water is.' :
    !isCoordinate(lat, lng) ? 'Your location is missing.' :
    null;

  if (problem) {
    if (req.file) fs.unlink(req.file.path, () => {});
    throw new HttpError(400, problem);
  }

  const { report, token } = await store.addReport({
    lat,
    lng,
    depth: body.depth,
    note: cleanText(body.note, 200),
    trapped: body.trapped === 'true',
    photoUrl: req.file ? `/uploads/${req.file.filename}` : null
  });

  broadcast('reports', 'forecast');
  res.status(201).json({ ...report, token });
});

// DELETE /api/reports/:id: remove your own report (needs the X-Report-Token header)
router.delete('/:id', async (req, res) => {
  const found = await store.getReportWithToken(req.params.id);
  if (!found) throw new HttpError(404, 'This report no longer exists.');
  if (!sameToken(req.get('X-Report-Token'), found.token)) throw new HttpError(403, 'Only the person who sent a report can remove it.');

  const removed = await store.removeReport(found.report.id);
  if (removed?.photoUrl) fs.unlink(path.join(UPLOAD_DIR, path.basename(removed.photoUrl)), () => {});

  broadcast('reports', 'forecast');
  res.json({ removed: found.report.id });
});

module.exports = router;
