const express = require('express');
const Leave = require('../models/Leave');
const User = require('../models/User');
const Attendance = require('../models/Attendance');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

const daysBetweenInclusive = (from, to) => {
  const start = new Date(from);
  const end = new Date(to);
  const diff = Math.round((end - start) / (1000 * 60 * 60 * 24)) + 1;
  return diff > 0 ? diff : 0;
};

router.post('/apply', protect, async (req, res) => {
  try {
    const { fromDate, toDate, reason } = req.body;
    if (!fromDate || !toDate || !reason) {
      return res.status(400).json({ message: 'fromDate, toDate and reason are required' });
    }
    const daysCount = daysBetweenInclusive(fromDate, toDate);
    if (daysCount <= 0) {
      return res.status(400).json({ message: 'toDate must be on or after fromDate' });
    }
    if (daysCount > req.user.leaveBalance) {
      return res.status(400).json({
        message: `Insufficient leave balance. Available: ${req.user.leaveBalance}, requested: ${daysCount}`,
      });
    }

    const leave = await Leave.create({
      employee: req.user._id,
      fromDate,
      toDate,
      daysCount,
      reason,
    });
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
  const leaves = await Leave.find(query)
    .populate('employee', 'name email employeeId department leaveBalance')
    .sort({ createdAt: -1 });
  res.json({ leaves });
});

router.put('/:id/review', protect, authorize('hr'), async (req, res) => {
  try {
    const { decision } = req.body; // 'Approved' | 'Rejected'
    if (!['Approved', 'Rejected'].includes(decision)) {
      return res.status(400).json({ message: "decision must be 'Approved' or 'Rejected'" });
    }

    const leave = await Leave.findById(req.params.id);
    if (!leave) return res.status(404).json({ message: 'Leave request not found' });
    if (leave.status !== 'Pending') {
      return res.status(400).json({ message: 'This leave request has already been reviewed' });
    }

    leave.status = decision;
    leave.reviewedBy = req.user._id;
    leave.reviewedAt = new Date();
    await leave.save();

    if (decision === 'Approved') {
      await User.findByIdAndUpdate(leave.employee, { $inc: { leaveBalance: -leave.daysCount } });

      const start = new Date(leave.fromDate);
      const end = new Date(leave.toDate);
      const ops = [];
      for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
        const dateStr = d.toISOString().split('T')[0];
        ops.push(
          Attendance.findOneAndUpdate(
            { employee: leave.employee, date: dateStr },
            { employee: leave.employee, date: dateStr, status: 'On Leave', leaveDeducted: 1 },
            { upsert: true, new: true }
          )
        );
      }
      await Promise.all(ops);
    }

    res.json({ message: `Leave request ${decision.toLowerCase()}`, leave });
  } catch (err) {
    res.status(500).json({ message: 'Failed to review leave request', error: err.message });
  }
});

module.exports = router;