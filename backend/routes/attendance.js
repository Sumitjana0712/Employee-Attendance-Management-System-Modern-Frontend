const express = require('express');
const Attendance = require('../models/Attendance');
const User = require('../models/User');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

const todayStr = () => new Date().toISOString().split('T')[0];

const isValidDescriptor = (descriptor) =>
  Array.isArray(descriptor) && descriptor.length === 128 && descriptor.every(Number.isFinite);

const verifyFace = async (userId, capturedDescriptor) => {
  const user = await User.findById(userId).select('+faceDescriptor');
  if (!user?.faceEnrolled) return { allowed: true, enrolled: false };
  if (!isValidDescriptor(capturedDescriptor) || !isValidDescriptor(user.faceDescriptor)) {
    return { allowed: false, message: 'Face verification is required.' };
  }

  const distance = Math.sqrt(capturedDescriptor.reduce((sum, value, index) =>
    sum + (value - user.faceDescriptor[index]) ** 2, 0));

  return distance < 0.45
    ? { allowed: true, enrolled: true }
    : { allowed: false, message: 'Face did not match. Please try again.' };
};

const computeHoursAndStatus = (checkIn, checkOut) => {
  const FULL_DAY_HOURS = Number(process.env.FULL_DAY_HOURS) || 8;
  const HALF_DAY_MIN_HOURS = Number(process.env.HALF_DAY_MIN_HOURS) || 4;
  const [lateHour, lateMin] = (process.env.LATE_AFTER_TIME || '10:00').split(':').map(Number);
  const workingHours = Math.round(((checkOut - checkIn) / 3600000) * 100) / 100;
  const lateThreshold = new Date(checkIn);
  lateThreshold.setHours(lateHour, lateMin, 0, 0);

  if (workingHours < HALF_DAY_MIN_HOURS) return { workingHours, status: 'Half-day', leaveDeducted: 0.5 };
  if (checkIn > lateThreshold) return { workingHours, status: 'Late', leaveDeducted: 0 };
  return { workingHours, status: 'Present', leaveDeducted: 0 };
};

router.post('/check-in', protect, async (req, res) => {
  try {
    const faceCheck = await verifyFace(req.user._id, req.body.faceDescriptor);
    if (!faceCheck.allowed) return res.status(401).json({ message: faceCheck.message });

    const date = todayStr();
    let record = await Attendance.findOne({ employee: req.user._id, date });
    if (record && record.checkIn) return res.status(400).json({ message: 'Already checked in today' });
    if (!record) record = new Attendance({ employee: req.user._id, date });

    record.checkIn = new Date();
    record.status = 'Present';
    await record.save();
    res.status(201).json({ message: 'Checked in successfully', attendance: record });
  } catch (err) {
    res.status(500).json({ message: 'Check-in failed', error: err.message });
  }
});

router.post('/check-out', protect, async (req, res) => {
  try {
    const faceCheck = await verifyFace(req.user._id, req.body.faceDescriptor);
    if (!faceCheck.allowed) return res.status(401).json({ message: faceCheck.message });

    const date = todayStr();
    const record = await Attendance.findOne({ employee: req.user._id, date });
    if (!record || !record.checkIn) return res.status(400).json({ message: 'You must check in before checking out' });
    if (record.checkOut) return res.status(400).json({ message: 'Already checked out today' });

    record.checkOut = new Date();
    const { workingHours, status, leaveDeducted } = computeHoursAndStatus(record.checkIn, record.checkOut);
    record.workingHours = workingHours;
    record.status = status;
    record.leaveDeducted = leaveDeducted;
    await record.save();
    if (leaveDeducted > 0) {
      await User.findByIdAndUpdate(req.user._id, { $inc: { leaveBalance: -leaveDeducted } });
    }

    res.json({ message: 'Checked out successfully', attendance: record });
  } catch (err) {
    res.status(500).json({ message: 'Check-out failed', error: err.message });
  }
});

router.get('/today', protect, async (req, res) => {
  const record = await Attendance.findOne({ employee: req.user._id, date: todayStr() });
  res.json({ attendance: record || null });
});

router.get('/history', protect, async (req, res) => {
  const { month } = req.query;
  const query = { employee: req.user._id };
  if (month) query.date = { $regex: `^${month}` };
  const records = await Attendance.find(query).sort({ date: -1 });
  res.json({ records });
});

router.get('/all', protect, authorize('hr'), async (req, res) => {
  const { date, month, employeeId } = req.query;
  const query = {};
  if (date) query.date = date;
  else if (month) query.date = { $regex: `^${month}` };
  if (employeeId) query.employee = employeeId;
  const records = await Attendance.find(query).populate('employee', 'name email employeeId department').sort({ date: -1 });
  res.json({ records });
});

router.post('/mark-absentees', protect, authorize('hr'), async (req, res) => {
  const date = req.body.date || todayStr();
  const employees = await User.find({ role: 'employee', isActive: true });
  const existing = await Attendance.find({ date }).distinct('employee');
  const existingIds = new Set(existing.map((id) => id.toString()));
  const toCreate = employees
    .filter((employee) => !existingIds.has(employee._id.toString()))
    .map((employee) => ({ employee: employee._id, date, status: 'Absent', leaveDeducted: 1 }));

  if (toCreate.length) {
    await Attendance.insertMany(toCreate);
    await Promise.all(toCreate.map((record) => User.findByIdAndUpdate(record.employee, { $inc: { leaveBalance: -1 } })));
  }
  res.json({ message: `Marked ${toCreate.length} employee(s) absent for ${date}` });
});

module.exports = router;
