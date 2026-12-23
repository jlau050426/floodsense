const path = require('path');
const express = require('express');

const { UPLOAD_DIR } = require('./middleware/upload');
const errorHandler = require('./middleware/errorHandler');

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '10kb' }));

app.use('/api/forecast', require('./routes/forecast'));
app.use('/api/reports', require('./routes/reports'));
app.use('/api/shelters', require('./routes/shelters'));
app.use('/api/sos', require('./routes/sos'));
app.use('/api/aid', require('./routes/aid'));
app.use('/api/simulation', require('./routes/simulation'));
app.use('/api/events', require('./routes/events'));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', database: 'not connected (data is kept in memory)' });
});

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Not found' });
});

app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '1d' }));
app.use(express.static(path.join(__dirname, '..', 'public')));

app.use(errorHandler);

module.exports = app;
