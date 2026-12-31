const express = require('express');
const User = require('../models/User');
const Company = require('../models/Company');
const Job = require('../models/Job');
const Application = require('../models/Application');
const Placement = require('../models/Placement');
const { allow } = require('../middleware/auth');

const router = express.Router();

router.get('/', allow('admin'), async (req, res) => {
  const [students, recruiters, admins, companies, jobs, applications, placements, placed] = await Promise.all([
    User.countDocuments({ role: 'student' }), User.countDocuments({ role: 'company' }), User.countDocuments({ role: 'admin' }),
    Company.countDocuments(), Job.countDocuments(), Application.countDocuments(), Placement.countDocuments(),
    Placement.distinct('student', { status: 'accepted' }),
  ]);
  res.json({ students, recruiters, admins, companies, jobs, applications, placements, placedStudents: placed.length });
});

module.exports = router;
