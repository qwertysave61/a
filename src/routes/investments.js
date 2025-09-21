const express = require('express');
const db = require('../config/database');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// GET /api/investments/my - list current user's investments
router.get('/my', authenticateToken, async (req, res) => {
  try {
    const items = await db('investments').where('user_id', req.user.id).orderBy('created_at', 'desc');
    res.json({ success: true, data: items });
  } catch (e) {
    console.error('investments/my error:', e);
    res.status(500).json({ success: false, message: 'Failed to fetch investments' });
  }
});

// POST /api/investments - create investment (basic placeholder flow)
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { type, amount } = req.body;
    if (!type || !amount || Number(amount) <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid type or amount' });
    }

    const result = await db.transaction(async (trx) => {
      const balance = await trx('user_balances').where('user_id', req.user.id).first();
      if (!balance || Number(balance.main_balance) < Number(amount)) {
        return { ok: false, code: 400, message: 'Insufficient balance' };
      }
      await trx('user_balances').where('user_id', req.user.id).decrement('main_balance', amount).increment('investment_balance', amount);
      const [id] = await trx('investments').insert({ user_id: req.user.id, type, amount, expected_return: 0, actual_return: 0, status: 'active' });
      await trx('transactions').insert({ user_id: req.user.id, type: 'investment', amount: -Number(amount), status: 'completed', description: 'Investment created', method: 'internal' });
      return { ok: true, id };
    });

    if (!result.ok) return res.status(result.code).json({ success: false, message: result.message });
    res.status(201).json({ success: true, message: 'Investment created', data: { id: result.id } });
  } catch (e) {
    console.error('investments/create error:', e);
    res.status(500).json({ success: false, message: 'Failed to create investment' });
  }
});

// POST /api/investments/profit/distribute - distribute profit by investment type and percentage
// Body: { investmentType: 'trade'|'real_estate'|'business', profitPercentage: number, note?: string }
router.post('/profit/distribute', authenticateToken, async (req, res) => {
  try {
    const { investmentType, profitPercentage, note } = req.body;
    if (!investmentType || typeof profitPercentage !== 'number') {
      return res.status(400).json({ success: false, message: 'investmentType and profitPercentage required' });
    }

    // Get all active investments of this type
    const result = await db.transaction(async (trx) => {
      const active = await trx('investments').where({ type: investmentType, status: 'active' });
      if (active.length === 0) return { ok: true, count: 0, totalProfit: 0 };

      let totalProfit = 0;
      const now = new Date();
      for (const inv of active) {
        const profit = Number(inv.amount) * (profitPercentage / 100);
        totalProfit += profit;
        // Credit user balance
        await trx('user_balances').where('user_id', inv.user_id).increment('main_balance', profit);
        // Record transaction
        await trx('transactions').insert({
          user_id: inv.user_id,
          type: 'profit',
          amount: profit,
          status: 'completed',
          description: note || `Profit distribution ${profitPercentage}% for ${investmentType}`,
          method: 'profit_distribution',
          created_at: now
        });
      }

      return { ok: true, count: active.length, totalProfit };
    });

    if (!result.ok) return res.status(500).json({ success: false, message: 'Profit distribution failed' });
    return res.json({ success: true, message: 'Profit distributed', data: { investors: result.count, totalProfit: result.totalProfit } });
  } catch (e) {
    console.error('investments/profit/distribute error:', e);
    res.status(500).json({ success: false, message: 'Failed to distribute profit' });
  }
});

// GET /api/investments/my/profits - current user's monthly profit history (last 12 months)
router.get('/my/profits', authenticateToken, async (req, res) => {
  try {
    const rows = await db('transactions')
      .select(
        db.raw('YEAR(created_at) as year'),
        db.raw('MONTH(created_at) as month'),
        db.raw('SUM(amount) as total')
      )
      .where({ user_id: req.user.id, type: 'profit', status: 'completed' })
      .whereRaw('created_at >= DATE_SUB(NOW(), INTERVAL 12 MONTH)')
      .groupByRaw('YEAR(created_at), MONTH(created_at)')
      .orderBy([{ column: 'year', order: 'asc' }, { column: 'month', order: 'asc' }]);

    res.json({ success: true, data: rows });
  } catch (e) {
    console.error('investments/my/profits error:', e);
    res.status(500).json({ success: false, message: 'Failed to fetch profit history' });
  }
});

module.exports = router;


