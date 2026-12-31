const connect = require('./db');
const path = require('path');
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const { seed, setAdminPassword } = require('./seed');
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
app.use('/api/uploads', uploads.serve);
for (const name of ['auth', 'users', 'companies', 'jobs', 'applications', 'placements', 'stats']) {
  app.use(`/api/${name}`, require(`../routes/${name}`));
}
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

// When hosted, this server also serves the built website. Unknown paths go to the React router.
const website = path.join(__dirname, '../../frontend/dist');
app.use(express.static(website));
app.get('/{*path}', (req, res) => res.sendFile(path.join(website, 'index.html'), (error) => {
  if (error && !res.headersSent) res.status(404).json({ error: 'Not found' });
}));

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
  await setAdminPassword();
  const port = process.env.PORT || 5000;
  // Local only unless a host sets HOST=0.0.0.0.
  app.listen(port, process.env.HOST || '127.0.0.1', (error) => {
    if (error) {
      console.error(`Cannot listen on port ${port}: ${error.message}`);
      process.exit(1);
    }
    console.log(`Backend ready on port ${port}`);
  });
})().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
