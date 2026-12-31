const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Company = require('../models/Company');

const router = express.Router();

router.post('/register', async (req, res) => {
  const { name, email, password, role = 'student', branch } = req.body || {};
  if (![name, email, password].every((value) => typeof value === 'string' && value.trim())) {
    return res.status(400).json({ error: 'Name, email and password are required' });
  }
  if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });
  if (!['student', 'company'].includes(role)) return res.status(403).json({ error: 'You cannot register with that role' });
  if (await User.exists({ email: email.trim().toLowerCase() })) return res.status(409).json({ error: 'Email already registered' });

  const user = new User({ name, email, password: await bcrypt.hash(password, 10), role, branch });
  await user.validate();
  if (role === 'company') {
    if (await Company.exists({ name: name.trim() })) return res.status(409).json({ error: 'Company already registered' });
    user.company = (await Company.create({ name: name.trim(), contactEmail: user.email }))._id;
  }
  await user.save();
  res.status(201).json({ message: 'User registered' });
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string') return res.status(400).json({ error: 'Email and password are required' });
  const user = await User.findOne({ email: email.trim().toLowerCase() });
  if (!user || !(await bcrypt.compare(password, user.password))) return res.status(401).json({ error: 'Invalid credentials' });
  const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '1d' });
  const { password: _, ...profile } = user.toObject();
  res.json({ token, user: profile });
});

module.exports = router;
