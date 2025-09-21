const express = require('express');
const db = require('../config/database');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// GET /api/financial-health/score - simplistic scoring placeholder
router.get('/score', authenticateToken, async (req, res) => {
  try {
    // Example score: (main_balance + piggy + investment_balance)/denominator - expenses factor
    const balances = await db('user_balances').where('user_id', req.user.id).first();
    if (!balances) return res.json({ success: true, data: { score: 0, grade: 'N/A' } });

    const incomeLast30 = await db('transactions')
      .where({ user_id: req.user.id, status: 'completed' })
      .where('amount', '>', 0)
      .whereRaw('created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)')
      .sum({ total: 'amount' }).first();

    const expensesLast30 = await db('transactions')
      .where({ user_id: req.user.id, status: 'completed' })
      .where('amount', '<', 0)
      .whereRaw('created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)')
      .sum({ total: 'amount' }).first();

    const liquid = Number(balances.main_balance) + Number(balances.piggy_bank_balance);
    const invested = Number(balances.investment_balance);
    const income = Math.max(0, Number(incomeLast30.total || 0));
    const expenses = Math.abs(Number(expensesLast30.total || 0));

    // Simple heuristic: normalize to 0..100
    let score = 0;
    score += Math.min(60, (liquid / 1000000) * 20); // up to 20 points for liquidity (1m so'm)
    score += Math.min(20, (invested / 2000000) * 20); // up to 20 points for investments
    score += Math.min(20, ((income - expenses) / 1000000) * 20); // up to 20 for positive cashflow
    score = Math.max(0, Math.min(100, Math.round(score)));

    const grade = score >= 80 ? 'A' : score >= 60 ? 'B' : score >= 40 ? 'C' : score >= 20 ? 'D' : 'E';

    res.json({ success: true, data: { score, grade, breakdown: { liquid, invested, income, expenses } } });
  } catch (e) {
    console.error('financial-health/score error:', e);
    res.status(500).json({ success: false, message: 'Failed to compute score' });
  }
});

module.exports = router;


