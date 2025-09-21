const express = require('express');
const db = require('../config/database');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// POST /api/budget - create budget entry
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { category, limitAmount, periodStart, periodEnd } = req.body;
    if (!category || !limitAmount || !periodStart || !periodEnd) {
      return res.status(400).json({ success: false, message: 'category, limitAmount, periodStart, periodEnd required' });
    }
    const [id] = await db('budgets').insert({ user_id: req.user.id, category, limit_amount: limitAmount, period_start: periodStart, period_end: periodEnd });
    res.status(201).json({ success: true, message: 'Budget created', data: { id } });
  } catch (e) {
    console.error('budget/create error:', e);
    res.status(500).json({ success: false, message: 'Failed to create budget' });
  }
});

// GET /api/budget/usage?category=Food&from=YYYY-MM-DD&to=YYYY-MM-DD
router.get('/usage', authenticateToken, async (req, res) => {
  try {
    const { category, from, to } = req.query;
    // Placeholder: use transactions as expenses (amount < 0)
    let query = db('transactions').select(db.raw('ABS(SUM(CASE WHEN amount < 0 THEN amount ELSE 0 END)) as spent'))
      .where({ user_id: req.user.id, status: 'completed' });
    if (from) query = query.where('created_at', '>=', from);
    if (to) query = query.where('created_at', '<=', to);
    // category mapping would exist if we tag transactions; placeholder without category filter
    const row = await query.first();
    res.json({ success: true, data: { spent: Number(row?.spent || 0) } });
  } catch (e) {
    console.error('budget/usage error:', e);
    res.status(500).json({ success: false, message: 'Failed to fetch budget usage' });
  }
});

module.exports = router;


