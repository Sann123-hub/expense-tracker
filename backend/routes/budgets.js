const router = require('express').Router();
const mongoose = require('mongoose');
const auth = require('../middleware/auth');
const Budget = require('../models/Budget');
const Transaction = require('../models/Transaction');
const { asyncHandler, HttpError } = require('../utils/asyncHandler');

router.use(auth);

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const currentMonth = () => new Date().toISOString().slice(0, 7);

function monthRange(month) {
  const [y, m] = month.split('-').map(Number);
  return { $gte: new Date(Date.UTC(y, m - 1, 1)), $lt: new Date(Date.UTC(y, m, 1)) };
}

// Actual spend per category for the month, scoped to the logged-in user.
async function spentByCategory(userId, month) {
  const rows = await Transaction.aggregate([
    { $match: { user: new mongoose.Types.ObjectId(userId), type: 'expense', date: monthRange(month) } },
    { $group: { _id: '$category', total: { $sum: '$amount' } } },
  ]);
  return rows.reduce((acc, r) => ({ ...acc, [r._id]: r.total }), {});
}

const withSpend = (budget, spent) => {
  const used = spent[budget.category] || 0;
  return {
    _id: budget._id,
    category: budget.category,
    limit: budget.limit,
    month: budget.month,
    spent: used,
    remaining: budget.limit - used,
    pct: Math.round((used / budget.limit) * 100),
  };
};

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const month = MONTH_RE.test(req.query.month || '') ? req.query.month : currentMonth();
    const [budgets, spent] = await Promise.all([
      Budget.find({ user: req.userId, month }).sort({ category: 1 }),
      spentByCategory(req.userId, month),
    ]);
    res.json(budgets.map((b) => withSpend(b, spent)));
  })
);

// Upsert: one budget per (user, month, category).
router.put(
  '/',
  asyncHandler(async (req, res) => {
    const { month, category, limit } = req.body;
    if (!MONTH_RE.test(month || '')) throw new HttpError(400, 'Month must be YYYY-MM');
    if (!category || !String(category).trim()) throw new HttpError(400, 'Category is required');
    const value = Number(limit);
    if (!Number.isFinite(value) || value <= 0) throw new HttpError(400, 'Limit must be a positive number');

    const budget = await Budget.findOneAndUpdate(
      { user: req.userId, month, category: String(category).trim() },
      { limit: Math.round(value * 100) / 100 },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );
    res.json(withSpend(budget, await spentByCategory(req.userId, month)));
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(400, 'Invalid id');
    const b = await Budget.findOneAndDelete({ _id: req.params.id, user: req.userId });
    if (!b) throw new HttpError(404, 'Budget not found');
    res.json({ message: 'Deleted' });
  })
);

module.exports = router;
