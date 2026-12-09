const express = require('express');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { protect } = require('../middleware/auth');

const router = express.Router();

const signToken = (user) => jwt.sign(
  { id: user._id, role: user.role },
  process.env.JWT_SECRET,
  { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
);

const isValidDescriptor = (descriptor) =>
  Array.isArray(descriptor) && descriptor.length === 128 && descriptor.every(Number.isFinite);

const faceDistance = (left, right) =>
  Math.sqrt(left.reduce((sum, value, index) => sum + (value - right[index]) ** 2, 0));

router.post('/register', async (req, res) => {
  try {
    const { name, email, password, department, role, faceDescriptor } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email and password are required' });
    }
    if (faceDescriptor && !isValidDescriptor(faceDescriptor)) {
      return res.status(400).json({ message: 'The face profile is invalid. Please try again.' });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(400).json({ message: 'An account with this email already exists' });
    }

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      department,
      role: role === 'hr' ? 'hr' : 'employee',
      faceDescriptor: faceDescriptor || undefined,
      faceEnrolled: Boolean(faceDescriptor),
    });

    const token = signToken(user);
    res.status(201).json({ token, user: user.toSafeObject() });
  } catch (err) {
    res.status(500).json({ message: 'Registration failed', error: err.message });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+faceDescriptor');
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }
    if (!user.isActive) {
      return res.status(403).json({ message: 'This account has been deactivated' });
    }

    const token = signToken(user);
    res.json({ token, user: user.toSafeObject() });
  } catch (err) {
    res.status(500).json({ message: 'Login failed', error: err.message });
  }
});

router.post('/face-login', async (req, res) => {
  try {
    const { faceDescriptor } = req.body;
    if (!isValidDescriptor(faceDescriptor)) {
      return res.status(400).json({ message: 'No valid face profile was captured.' });
    }

    const users = await User.find({ faceEnrolled: true, isActive: true }).select('+faceDescriptor');
    let match = null;
    let closestDistance = 0.45;

    for (const user of users) {
      if (!isValidDescriptor(user.faceDescriptor)) continue;
      const distance = faceDistance(faceDescriptor, user.faceDescriptor);
      if (distance < closestDistance) {
        closestDistance = distance;
        match = user;
      }
    }

    if (!match) {
      return res.status(401).json({ message: 'Face not recognized. Try again or use your password.' });
    }

    const token = signToken(match);
    res.json({ token, user: match.toSafeObject() });
  } catch (err) {
    res.status(500).json({ message: 'Face login failed', error: err.message });
  }
});

router.post('/face/enroll', protect, async (req, res) => {
  try {
    const { faceDescriptor } = req.body;
    if (!isValidDescriptor(faceDescriptor)) {
      return res.status(400).json({ message: 'A clear face profile could not be captured.' });
    }

    const user = await User.findById(req.user._id).select('+faceDescriptor');
    user.faceDescriptor = faceDescriptor;
    user.faceEnrolled = true;
    await user.save();

    res.json({ message: 'Face profile enrolled successfully', user: user.toSafeObject() });
  } catch (err) {
    res.status(500).json({ message: 'Face enrollment failed', error: err.message });
  }
});

router.get('/me', protect, async (req, res) => {
  res.json({ user: req.user.toSafeObject ? req.user.toSafeObject() : req.user });
});

module.exports = router;
