const jwt = require('jsonwebtoken');
const User = require('../models/User');

// The account is read on every request, so a deleted user's token stops working at once.
const auth = async (req, res, next) => {
  const token = (req.get('Authorization') || '').replace('Bearer ', '');
  let id;
  try {
    ({ id } = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] }));
  } catch {
    return res.status(401).json({ error: 'Please log in' });
  }
  req.user = await User.findById(id).select('-password');
  if (!req.user) return res.status(401).json({ error: 'Please log in' });
  next();
};

const allow = (...roles) => [auth, (req, res, next) => (
  roles.includes(req.user.role) ? next() : res.status(403).json({ error: 'You do not have access to this' })
)];

const pick = (body, fields) => Object.fromEntries(
  fields.filter((field) => body?.[field] !== undefined).map((field) => [field, body[field]]),
);

const found = (record, name) => {
  if (!record) throw Object.assign(new Error(`${name} not found`), { status: 404 });
  return record;
};

const updated = { returnDocument: 'after', runValidators: true };

module.exports = { auth, allow, pick, found, updated };
