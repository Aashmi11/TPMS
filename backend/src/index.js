const connect = require('./db');
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const { seed } = require('./seed');
const uploads = require('./uploads');

const app = express();
app.disable('x-powered-by');
app.use(cors({ origin: ['http://localhost:5173', 'http://127.0.0.1:5173'] }));
app.use(express.json());

app.get('/api/health', async (req, res) => {
  try {
    await mongoose.connection.db.admin().ping();
    res.json({ status: 'ok', database: 'connected', name: mongoose.connection.name });
  } catch {
    res.status(503).json({ status: 'error', database: 'disconnected' });
  }
});
// File names are random UUIDs, so a link works only for someone who was given it.
app.use('/api/uploads', express.static(uploads.root, {
  index: false,
  setHeaders: (res) => res.set('X-Content-Type-Options', 'nosniff'),
}));
for (const name of ['auth', 'users', 'companies', 'jobs', 'applications', 'placements', 'stats']) {
  app.use(`/api/${name}`, require(`../routes/${name}`));
}
app.use((req, res) => res.status(404).json({ error: 'Not found' }));

app.use((error, req, res, next) => {
  let status = error.status || 500;
  if (['ValidationError', 'CastError', 'MulterError'].includes(error.name)) status = 400;
  if (error.code === 11000) status = 409;
  if (status === 500) console.error(error);
  const message = status === 500 ? 'Server error' : error.code === 11000 ? 'That record already exists' : error.message;
  res.status(status).json({ error: message });
});

(async () => {
  await connect();
  if (process.env.DEMO_SEED === 'true') await seed();
  const port = process.env.PORT || 5000;
  // Local only: the demo accounts use a published password.
  app.listen(port, '127.0.0.1', (error) => {
    if (error) {
      console.error(`Cannot listen on port ${port}: ${error.message}`);
      process.exit(1);
    }
    console.log(`Backend ready: http://localhost:${port}/api/health`);
  });
})().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
