const express = require('express');
const Leave = require('../models/Leave');
const User = require('../models/User');
const Attendance = require('../models/Attendance');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

const localDateStr = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const daysBetweenInclusive = (from, to) => {
  const start = new Date(`${from}T00:00:00`);
  const end = new Date(`${to}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 0;
  const diff = Math.round((end - start) / 86400000) + 1;
  return diff > 0 ? diff : 0;
};

router.post('/apply', protect, async (req, res) => {
  try {
    const { fromDate, toDate, reason } = req.body;
    const trimmedReason = typeof reason === 'string' ? reason.trim() : '';
    if (!fromDate || !toDate || !trimmedReason) return res.status(400).json({ message: 'fromDate, toDate and reason are required' });

    const daysCount = daysBetweenInclusive(fromDate, toDate);
    if (daysCount <= 0) return res.status(400).json({ message: 'toDate must be on or after fromDate' });
    if (fromDate < localDateStr()) return res.status(400).json({ message: 'Leave cannot start in the past' });

    const employee = await User.findById(req.user._id);
    if (!employee) return res.status(404).json({ message: 'Employee not found' });
    if (daysCount > employee.leaveBalance) return res.status(400).json({ message: `Insufficient leave balance. Available: ${employee.leaveBalance}, requested: ${daysCount}` });

    const overlapping = await Leave.findOne({ employee: employee._id, status: { $ne: 'Rejected' }, fromDate: { $lte: toDate }, toDate: { $gte: fromDate } });
    if (overlapping) return res.status(400).json({ message: 'You already have a leave request overlapping these dates' });

    const leave = await Leave.create({ employee: employee._id, fromDate, toDate, daysCount, reason: trimmedReason });
    res.status(201).json({ message: 'Leave request submitted', leave });
  } catch (err) {
    res.status(500).json({ message: 'Failed to submit leave request', error: err.message });
  }
});

router.get('/my', protect, async (req, res) => {
  const leaves = await Leave.find({ employee: req.user._id }).sort({ createdAt: -1 });
  res.json({ leaves, leaveBalance: req.user.leaveBalance });
});

router.get('/all', protect, authorize('hr'), async (req, res) => {
  const { status } = req.query;
  const query = {};
  if (status) query.status = status;
  const leaves = await Leave.find(query).populate('employee', 'name email employeeId department leaveBalance').sort({ createdAt: -1 });
  res.json({ leaves });
});

router.put('/:id/review', protect, authorize('hr'), async (req, res) => {
  try {
    const { decision } = req.body;
    if (!['Approved', 'Rejected'].includes(decision)) return res.status(400).json({ message: "decision must be 'Approved' or 'Rejected'" });

    const leave = await Leave.findById(req.params.id);
    if (!leave) return res.status(404).json({ message: 'Leave request not found' });
    if (leave.status !== 'Pending') return res.status(400).json({ message: 'This leave request has already been reviewed' });

    leave.status = decision;
    leave.reviewedBy = req.user._id;
    leave.reviewedAt = new Date();

    if (decision === 'Approved') {
      const employee = await User.findById(leave.employee);
      if (!employee) return res.status(404).json({ message: 'Employee not found' });
      if (leave.daysCount > employee.leaveBalance) return res.status(400).json({ message: 'Employee has insufficient leave balance' });
      await User.findByIdAndUpdate(employee._id, { $inc: { leaveBalance: -leave.daysCount } });

      const start = new Date(`${leave.fromDate}T00:00:00`);
      const end = new Date(`${leave.toDate}T00:00:00`);
      for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
        const dateStr = localDateStr(d);
        await Attendance.findOneAndUpdate(
          { employee: leave.employee, date: dateStr },
          { $setOnInsert: { employee: leave.employee, date: dateStr, status: 'On Leave', leaveDeducted: 1 } },
          { upsert: true }
        );
      }
    }

    await leave.save();
    res.json({ message: `Leave request ${decision.toLowerCase()}`, leave });
  } catch (err) {
    res.status(500).json({ message: 'Failed to review leave request', error: err.message });
  }
});

module.exports = router;
