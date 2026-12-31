const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env'), quiet: true });
const mongoose = require('mongoose');

module.exports = async function connect() {
  for (const key of ['MONGO_URI', 'JWT_SECRET']) {
    if (!process.env[key]) throw new Error(`${key} is missing from backend/.env. Run: npm run setup`);
  }
  if (!['local', 'mongodb'].includes(process.env.UPLOAD_STORAGE || 'local')) throw new Error('UPLOAD_STORAGE must be local or mongodb');
  try {
    await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 15000 });
  } catch (error) {
    let hint = 'In Atlas, open Network Access and allow your current IP address.';
    if (/querySrv|ENOTFOUND|EAI_AGAIN/.test(error.message)) hint = 'DNS lookup failed. Set your Windows DNS server to 1.1.1.1 or 8.8.8.8, or turn off your VPN.';
    if (/auth/i.test(error.message)) hint = 'Atlas rejected the username or password. Check Database Access and MONGO_URI.';
    throw new Error(`MongoDB connection failed: ${error.message}\nHint: ${hint}`);
  }
  console.log(`MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`);
};
