const express = require('express');
const Application = require('../models/Application');
const Job = require('../models/Job');
const uploads = require('../src/uploads');
const { allow, found } = require('../middleware/auth');

const router = express.Router();
const JOB = { path: 'job', populate: { path: 'company', select: 'name location' } };
const STUDENT = ['student', 'name email phone branch cgpa'];

router.post('/jobs/:jobId/apply', allow('student'), uploads.receive('resume'), async (req, res) => {
  const job = found(await Job.findById(req.params.jobId), 'Job');
  const reject = (status, error) => res.status(status).json({ error });
  // A date-only deadline is stored as midnight UTC, so it stays open through that day.
  if (job.deadline && job.deadline.getTime() + 24 * 60 * 60 * 1000 < Date.now()) return reject(400, 'The deadline has passed');
  if (job.cgpaCriteria && !(req.user.cgpa >= job.cgpaCriteria)) return reject(400, `This job needs a CGPA of at least ${job.cgpaCriteria}`);
  if (job.branchEligibility.length && !job.branchEligibility.includes(req.user.branch)) return reject(400, 'Your branch is not eligible for this job');
  if (await Application.exists({ student: req.user.id, job: job._id })) return reject(409, 'Already applied for this job');
  const resumeUrl = req.file ? await uploads.save('resume', req.file) : req.user.resumeUrl;
  if (!resumeUrl) return reject(400, 'Upload a resume first');
  res.status(201).json(await Application.create({ student: req.user.id, job: job._id, resumeUrl }));
});

router.get('/me', allow('student'), async (req, res) => {
  res.json(await Application.find({ student: req.user.id }).populate(JOB).sort('-appliedAt'));
});
router.get('/', allow('admin'), async (req, res) => {
  res.json(await Application.find().populate(...STUDENT).populate(JOB).sort('-appliedAt'));
});
router.get('/company', allow('company'), async (req, res) => {
  const jobs = await Job.find({ company: req.user.company }).distinct('_id');
  res.json(await Application.find({ job: { $in: jobs } }).populate(...STUDENT).populate(JOB).sort('-appliedAt'));
});

router.put('/:id/status', allow('admin', 'company'), async (req, res) => {
  const application = found(await Application.findById(req.params.id).populate('job'), 'Application');
  if (req.user.role === 'company' && String(application.job?.company) !== String(req.user.company)) {
    return res.status(403).json({ error: 'This application is not for your company' });
  }
  application.set({ status: req.body?.status, remarks: req.body?.remarks });
  res.json(await application.save());
});

module.exports = router;
