const express = require('express');
const User = require('../models/User');
const Attendance = require('../models/Attendance');
const Leave = require('../models/Leave');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

const todayStr = () => new Date().toISOString().split('T')[0];
const monthStr = () => todayStr().slice(0, 7);

router.get('/employee', protect, async (req, res) => {
  const month = req.query.month || monthStr();
  const records = await Attendance.find({
    employee: req.user._id,
    date: { $regex: `^${month}` },
  });

  const summary = {
    Present: 0,
    Late: 0,
    'Half-day': 0,
    Absent: 0,
    'On Leave': 0,
  };
  let totalHours = 0;
  records.forEach((r) => {
    summary[r.status] = (summary[r.status] || 0) + 1;
    totalHours += r.workingHours || 0;
  });

  res.json({
    month,
    summary,
    totalHours: Math.round(totalHours * 100) / 100,
    leaveBalance: req.user.leaveBalance,
    recordCount: records.length,
  });
});

router.get('/hr', protect, authorize('hr'), async (req, res) => {
  const date = req.query.date || todayStr();

  const totalEmployees = await User.countDocuments({ role: 'employee', isActive: true });
  const todayRecords = await Attendance.find({ date }).populate(
    'employee',
    'name email employeeId department'
  );

  const statusCounts = { Present: 0, Late: 0, 'Half-day': 0, Absent: 0, 'On Leave': 0 };
  todayRecords.forEach((r) => {
    statusCounts[r.status] = (statusCounts[r.status] || 0) + 1;
  });
  const notMarked = totalEmployees - todayRecords.length;

  const pendingLeaves = await Leave.countDocuments({ status: 'Pending' });

  res.json({
    date,
    totalEmployees,
    statusCounts,
    notMarked: notMarked > 0 ? notMarked : 0,
    pendingLeaves,
    todayRecords,
  });
});

router.get('/employees', protect, authorize('hr'), async (req, res) => {
  const employees = await User.find({ role: 'employee' }).select('-password');
  res.json({ employees });
});

module.exports = router;