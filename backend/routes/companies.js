const express = require('express');
const Company = require('../models/Company');
const Job = require('../models/Job');
const Placement = require('../models/Placement');
const { auth, allow, pick, found, updated } = require('../middleware/auth');

const router = express.Router();
const FIELDS = ['name', 'location', 'industry', 'contactEmail', 'contactPhone', 'description'];

router.get('/', auth, async (req, res) => res.json(await Company.find().sort('name')));
router.get('/:id', auth, async (req, res) => res.json(found(await Company.findById(req.params.id), 'Company')));
router.post('/', allow('admin'), async (req, res) => res.status(201).json(await Company.create(pick(req.body, FIELDS))));
router.put('/:id', allow('admin', 'company'), async (req, res) => {
  if (req.user.role === 'company' && String(req.user.company) !== req.params.id) return res.status(403).json({ error: 'This is not your company' });
  res.json(found(await Company.findByIdAndUpdate(req.params.id, pick(req.body, FIELDS), updated), 'Company'));
});
router.delete('/:id', allow('admin'), async (req, res) => {
  const company = found(await Company.findById(req.params.id), 'Company');
  if (await Job.exists({ company: company._id }) || await Placement.exists({ company: company._id })) {
    return res.status(409).json({ error: 'Delete this company\'s jobs and placements first' });
  }
  await company.deleteOne();
  res.json({ message: 'Company deleted' });
});

module.exports = router;
