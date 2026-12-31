const express = require('express');
const User = require('../models/User');
const Application = require('../models/Application');
const Placement = require('../models/Placement');
const uploads = require('../src/uploads');
const { auth, allow, pick, found, updated } = require('../middleware/auth');

const router = express.Router();
const FIELDS = ['name', 'phone', 'branch', 'cgpa', 'skills', 'course', 'year'];
const update = (id, data) => User.findByIdAndUpdate(id, data, updated).select('-password');

router.get('/me/profile', auth, (req, res) => res.json(req.user));
router.put('/me/profile', auth, async (req, res) => res.json(await update(req.user.id, pick(req.body, FIELDS))));

for (const [kind, field] of [['picture', 'profilePicUrl'], ['resume', 'resumeUrl']]) {
  router.post(`/me/profile/${kind}`, auth, uploads.receive(kind), async (req, res) => {
    if (!req.file) return res.status(400).json({ error: `Choose a ${kind} file` });
    res.json(await update(req.user.id, { [field]: await uploads.save(kind, req.file) }));
  });
}

router.get('/', allow('admin'), async (req, res) => res.json(await User.find().select('-password').sort('name')));
router.get('/:id', auth, async (req, res) => {
  if (req.user.role !== 'admin' && req.user.id !== req.params.id) return res.status(403).json({ error: 'You do not have access to this' });
  res.json(found(await User.findById(req.params.id).select('-password'), 'User'));
});
router.put('/:id', allow('admin'), async (req, res) => res.json(found(await update(req.params.id, pick(req.body, FIELDS)), 'User')));
router.delete('/:id', allow('admin'), async (req, res) => {
  if (req.user.id === req.params.id) return res.status(400).json({ error: 'You cannot delete your own account' });
  const user = found(await User.findByIdAndDelete(req.params.id), 'User');
  await Promise.all([Application.deleteMany({ student: user._id }), Placement.deleteMany({ student: user._id })]);
  res.json({ message: 'User deleted' });
});

module.exports = router;
