const multer = require('multer');

// Turns any error into a JSON response the page can show.
// Express 5 passes errors thrown in async route handlers here automatically.
module.exports = (err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    const message = err.code === 'LIMIT_FILE_SIZE'
      ? 'The photo is too large. The limit is 5 MB.'
      : 'The photo could not be uploaded.';
    return res.status(400).json({ error: message });
  }

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'The request body is not valid JSON.' });
  }

  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Something went wrong on the server.' : err.message });
};
