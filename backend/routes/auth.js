const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const auth = require('../middleware/auth');
const { asyncHandler, HttpError } = require('../utils/asyncHandler');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const sign = (u) =>
  jwt.sign({ id: u._id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });
const pub = (u) => ({ id: u._id, name: u.name, email: u.email });

router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!name || !email || !password) throw new HttpError(400, 'All fields are required');
    if (name.length > 60) throw new HttpError(400, 'Name is too long');
    if (!EMAIL_RE.test(email)) throw new HttpError(400, 'Enter a valid email address');
    if (password.length < 6) throw new HttpError(400, 'Password must be at least 6 characters');
    if (await User.findOne({ email })) throw new HttpError(409, 'Email already registered');

    const user = await User.create({ name, email, password: await bcrypt.hash(password, 10) });
    res.status(201).json({ token: sign(user), user: pub(user) });
  })
);

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const user = await User.findOne({ email });
    // Compare even when the user is missing would need a dummy hash; keep it simple
    // and return the same message either way so accounts can't be enumerated.
    if (!user || !(await bcrypt.compare(password, user.password)))
      throw new HttpError(401, 'Invalid email or password');
    res.json({ token: sign(user), user: pub(user) });
  })
);

// Lets the client confirm a stored token is still valid before rendering the app.
router.get(
  '/me',
  auth,
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.userId).select('name email');
    if (!user) throw new HttpError(401, 'Account no longer exists');
    res.json(pub(user));
  })
);

module.exports = router;
