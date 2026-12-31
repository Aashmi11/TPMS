const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['admin', 'company', 'student'], default: 'student' },
  company: { type: mongoose.Schema.Types.ObjectId, ref: 'Company' },
  phone: String,
  branch: String,
  cgpa: { type: Number, min: 0, max: 10 },
  skills: [String],
  profilePicUrl: String,
  resumeUrl: String,
  course: String,
  year: Number,
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('User', userSchema);