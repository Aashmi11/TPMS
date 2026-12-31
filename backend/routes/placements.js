const express = require('express');
const Placement = require('../models/Placement');
const User = require('../models/User');
const Company = require('../models/Company');
const { auth, allow, pick, found, updated } = require('../middleware/auth');

const router = express.Router();
const FIELDS = ['student', 'company', 'role', 'salary', 'placementDate', 'status'];
const NAMES = [{ path: 'student', select: 'name email' }, { path: 'company', select: 'name' }];
// Students and recruiters see only their own placements.
const visible = ({ role, _id, company }) => ({ admin: {}, student: { student: _id }, company: { company } })[role];

router.get('/', auth, async (req, res) => {
  res.json(await Placement.find(visible(req.user)).populate(NAMES).sort('-placementDate'));
});
router.get('/:id', auth, async (req, res) => {
  res.json(found(await Placement.findOne({ $and: [{ _id: req.params.id }, visible(req.user)] }).populate(NAMES), 'Placement'));
});
router.post('/', allow('admin'), async (req, res) => {
  const placement = new Placement(pick(req.body, FIELDS));
  await placement.validate();
  found(await User.exists({ _id: placement.student, role: 'student' }), 'Student');
  found(await Company.exists({ _id: placement.company }), 'Company');
  await placement.save();
  res.status(201).json(await placement.populate(NAMES));
});
router.put('/:id', allow('admin'), async (req, res) => {
  const data = pick(req.body, ['role', 'salary', 'placementDate', 'status']);
  res.json(found(await Placement.findByIdAndUpdate(req.params.id, data, updated).populate(NAMES), 'Placement'));
});
router.delete('/:id', allow('admin'), async (req, res) => {
  found(await Placement.findByIdAndDelete(req.params.id), 'Placement');
  res.json({ message: 'Placement deleted' });
});

module.exports = router;
