const express = require('express');
const Attendance = require('../models/Attendance');
const User = require('../models/User');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

const todayStr = () => new Date().toISOString().split('T')[0];

const computeHoursAndStatus = (checkIn, checkOut) => {
  const FULL_DAY_HOURS = Number(process.env.FULL_DAY_HOURS) || 8;
  const HALF_DAY_MIN_HOURS = Number(process.env.HALF_DAY_MIN_HOURS) || 4;
  const [lateHour, lateMin] = (process.env.LATE_AFTER_TIME || '10:00').split(':').map(Number);

  const workingHours = Math.round(((checkOut - checkIn) / (1000 * 60 * 60)) * 100) / 100;

  const lateThreshold = new Date(checkIn);
  lateThreshold.setHours(lateHour, lateMin, 0, 0);

  let status;
  let leaveDeducted = 0;

  if (workingHours < HALF_DAY_MIN_HOURS) {
    status = 'Half-day';
    leaveDeducted = 0.5;
  } else if (checkIn > lateThreshold) {
    status = 'Late';
  } else if (workingHours < FULL_DAY_HOURS) {
    status = 'Present'; 
  } else {
    status = 'Present';
  }

  return { workingHours, status, leaveDeducted };
};

router.post('/check-in', protect, async (req, res) => {
  try {
    const date = todayStr();
    let record = await Attendance.findOne({ employee: req.user._id, date });

    if (record && record.checkIn) {
      return res.status(400).json({ message: 'Already checked in today' });
    }

    if (!record) {
      record = new Attendance({ employee: req.user._id, date });
    }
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
    const date = todayStr();
    const record = await Attendance.findOne({ employee: req.user._id, date });

    if (!record || !record.checkIn) {
      return res.status(400).json({ message: 'You must check in before checking out' });
    }
    if (record.checkOut) {
      return res.status(400).json({ message: 'Already checked out today' });
    }

    record.checkOut = new Date();
    const { workingHours, status, leaveDeducted } = computeHoursAndStatus(
      record.checkIn,
      record.checkOut
    );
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
  if (month) {
    query.date = { $regex: `^${month}` };
  }
  const records = await Attendance.find(query).sort({ date: -1 });
  res.json({ records });
});

router.get('/all', protect, authorize('hr'), async (req, res) => {
  const { date, month, employeeId } = req.query;
  const query = {};
  if (date) query.date = date;
  else if (month) query.date = { $regex: `^${month}` };
  if (employeeId) query.employee = employeeId;

  const records = await Attendance.find(query)
    .populate('employee', 'name email employeeId department')
    .sort({ date: -1 });
  res.json({ records });
});

router.post('/mark-absentees', protect, authorize('hr'), async (req, res) => {
  const date = req.body.date || todayStr();
  const employees = await User.find({ role: 'employee', isActive: true });
  const existing = await Attendance.find({ date }).distinct('employee');
  const existingIds = new Set(existing.map((id) => id.toString()));

  const toCreate = employees
    .filter((e) => !existingIds.has(e._id.toString()))
    .map((e) => ({ employee: e._id, date, status: 'Absent', leaveDeducted: 1 }));

  if (toCreate.length > 0) {
    await Attendance.insertMany(toCreate);
    await Promise.all(
      toCreate.map((rec) => User.findByIdAndUpdate(rec.employee, { $inc: { leaveBalance: -1 } }))
    );
  }

  res.json({ message: `Marked ${toCreate.length} employee(s) absent for ${date}` });
});

module.exports = router;