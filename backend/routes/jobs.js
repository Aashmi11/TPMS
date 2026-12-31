const express = require('express');
const Job = require('../models/Job');
const Application = require('../models/Application');
const { auth, allow, pick, found } = require('../middleware/auth');

const router = express.Router();
const FIELDS = ['title', 'description', 'location', 'salary', 'skillsRequired', 'branchEligibility', 'cgpaCriteria', 'deadline'];
const COMPANY = ['company', 'name location industry'];

// Loads a job and checks that a recruiter belongs to the company that posted it.
const ownJob = async (req) => {
  const job = found(await Job.findById(req.params.id), 'Job');
  if (req.user.role === 'company' && String(job.company) !== String(req.user.company)) {
    throw Object.assign(new Error('This is not your job posting'), { status: 403 });
  }
  return job;
};

router.get('/', auth, async (req, res) => {
  const filter = req.user.role === 'company' ? { company: req.user.company } : {};
  res.json(await Job.find(filter).populate(...COMPANY).sort('-postedAt'));
});
router.get('/:id', auth, async (req, res) => res.json(found(await Job.findById(req.params.id).populate(...COMPANY), 'Job')));
router.post('/', allow('admin', 'company'), async (req, res) => {
  const company = req.user.role === 'company' ? req.user.company : req.body?.company;
  res.status(201).json(await Job.create({ ...pick(req.body, FIELDS), company, postedBy: req.user.id }));
});
router.put('/:id', allow('admin', 'company'), async (req, res) => {
  const job = await ownJob(req);
  res.json(await job.set(pick(req.body, FIELDS)).save());
});
router.delete('/:id', allow('admin', 'company'), async (req, res) => {
  const job = await ownJob(req);
  await Application.deleteMany({ job: job._id });
  await job.deleteOne();
  res.json({ message: 'Job deleted' });
});

module.exports = router;
