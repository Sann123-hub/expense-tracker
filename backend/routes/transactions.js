const router = require('express').Router();
const mongoose = require('mongoose');
const auth = require('../middleware/auth');
const Transaction = require('../models/Transaction');
const { asyncHandler, HttpError } = require('../utils/asyncHandler');

router.use(auth);

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

// Month is always interpreted in UTC so a record never drifts between months.
function monthRange(month) {
  const [y, m] = month.split('-').map(Number);
  return { $gte: new Date(Date.UTC(y, m - 1, 1)), $lt: new Date(Date.UTC(y, m, 1)) };
}

// Filter is ALWAYS scoped to the logged-in user.
function buildFilter(req) {
  const f = { user: new mongoose.Types.ObjectId(req.userId) };
  const { category, type, month } = req.query; // month = YYYY-MM
  if (category) f.category = category;
  if (type) f.type = type;
  if (MONTH_RE.test(month || '')) f.date = monthRange(month);
  return f;
}

function parsePayload(body) {
  const { type, amount, category, description, date } = body;
  if (!['income', 'expense'].includes(type)) throw new HttpError(400, 'Type must be income or expense');
  const value = Number(amount);
  if (!Number.isFinite(value) || value <= 0) throw new HttpError(400, 'Amount must be a positive number');
  if (!category || !String(category).trim()) throw new HttpError(400, 'Category is required');
  const when = date ? new Date(date) : new Date();
  if (Number.isNaN(when.getTime())) throw new HttpError(400, 'Invalid date');
  return {
    type,
    amount: Math.round(value * 100) / 100,
    category: String(category).trim().slice(0, 60),
    description: String(description || '').trim().slice(0, 280),
    date: when,
  };
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const limit = Math.min(Math.max(Number(req.query.limit) || 500, 1), 2000);
    res.json(await Transaction.find(buildFilter(req)).sort({ date: -1, createdAt: -1 }).limit(limit));
  })
);

router.get(
  '/categories',
  asyncHandler(async (req, res) => {
    res.json(await Transaction.distinct('category', { user: req.userId }));
  })
);

router.get(
  '/summary',
  asyncHandler(async (req, res) => {
    const rows = await Transaction.aggregate([
      { $match: buildFilter(req) },
      { $group: { _id: { type: '$type', category: '$category' }, total: { $sum: '$amount' } } },
    ]);
    let income = 0;
    let expense = 0;
    const expenseByCategory = {};
    rows.forEach((r) => {
      if (r._id.type === 'income') income += r.total;
      else {
        expense += r.total;
        expenseByCategory[r._id.category] = (expenseByCategory[r._id.category] || 0) + r.total;
      }
    });
    res.json({ income, expense, balance: income - expense, expenseByCategory });
  })
);

// Monthly income/expense totals for the last N months (for the trend chart).
router.get(
  '/trend',
  asyncHandler(async (req, res) => {
    const months = Math.min(Math.max(Number(req.query.months) || 6, 1), 24);
    const now = new Date();
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - months + 1, 1));
    const rows = await Transaction.aggregate([
      { $match: { user: new mongoose.Types.ObjectId(req.userId), date: { $gte: start } } },
      {
        $group: {
          _id: { month: { $dateToString: { format: '%Y-%m', date: '$date' } }, type: '$type' },
          total: { $sum: '$amount' },
        },
      },
    ]);

    const buckets = new Map();
    for (let i = 0; i < months; i += 1) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - months + 1 + i, 1));
      const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
      buckets.set(key, { month: key, income: 0, expense: 0 });
    }
    rows.forEach((r) => {
      const b = buckets.get(r._id.month);
      if (b) b[r._id.type] = r.total;
    });
    res.json([...buckets.values()]);
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const payload = parsePayload(req.body);
    const t = await Transaction.create({ user: req.userId, ...payload });
    res.status(201).json(t);
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(400, 'Invalid id');
    const payload = parsePayload(req.body);
    const t = await Transaction.findOneAndUpdate(
      { _id: req.params.id, user: req.userId }, // ownership is part of the match
      payload,
      { new: true, runValidators: true }
    );
    if (!t) throw new HttpError(404, 'Transaction not found');
    res.json(t);
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(400, 'Invalid id');
    const t = await Transaction.findOneAndDelete({ _id: req.params.id, user: req.userId });
    if (!t) throw new HttpError(404, 'Transaction not found');
    res.json({ message: 'Deleted' });
  })
);

module.exports = router;
