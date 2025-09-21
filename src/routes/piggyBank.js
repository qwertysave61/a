const express = require('express');
const db = require('../config/database');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// POST /api/piggy-bank - create piggy goal
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { goalName, goalAmount, term, targetDate } = req.body;
    if (!goalName || !goalAmount) return res.status(400).json({ success: false, message: 'goalName and goalAmount required' });
    const [id] = await db('piggy_banks').insert({ user_id: req.user.id, goal_name: goalName, goal_amount: goalAmount, term: term || 'short', target_date: targetDate || null, status: 'active' });
    res.status(201).json({ success: true, message: 'Piggy bank created', data: { id } });
  } catch (e) {
    console.error('piggy-bank/create error:', e);
    res.status(500).json({ success: false, message: 'Failed to create piggy bank' });
  }
});

// POST /api/piggy-bank/:id/fund - move money from main_balance to piggy
router.post('/:id/fund', authenticateToken, async (req, res) => {
  try {
    const { amount } = req.body;
    const { id } = req.params;
    if (!amount || Number(amount) <= 0) return res.status(400).json({ success: false, message: 'Valid amount required' });

    const result = await db.transaction(async (trx) => {
      const goal = await trx('piggy_banks').where({ id, user_id: req.user.id, status: 'active' }).first();
      if (!goal) return { ok: false, code: 404, message: 'Piggy goal not found' };

      const balance = await trx('user_balances').where('user_id', req.user.id).first();
      if (!balance || Number(balance.main_balance) < Number(amount)) return { ok: false, code: 400, message: 'Insufficient balance' };

      await trx('user_balances').where('user_id', req.user.id).decrement('main_balance', amount).increment('piggy_bank_balance', amount);
      await trx('piggy_banks').where({ id }).increment('current_amount', amount);
      await trx('transactions').insert({ user_id: req.user.id, type: 'transfer', amount: -Number(amount), status: 'completed', description: 'Fund piggy bank', method: 'piggy_fund' });
      return { ok: true };
    });

    if (!result.ok) return res.status(result.code).json({ success: false, message: result.message });
    return res.json({ success: true, message: 'Piggy funded' });
  } catch (e) {
    console.error('piggy-bank/fund error:', e);
    return res.status(500).json({ success: false, message: 'Failed to fund piggy bank' });
  }
});

// POST /api/piggy-bank/:id/convert - convert piggy funds to purchase (deduct piggy, leave main intact)
router.post('/:id/convert', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const result = await db.transaction(async (trx) => {
      const goal = await trx('piggy_banks').where({ id, user_id: req.user.id, status: 'active' }).first();
      if (!goal) return { ok: false, code: 404, message: 'Piggy goal not found' };
      if (Number(goal.current_amount) <= 0) return { ok: false, code: 400, message: 'No funds to convert' };

      // For placeholder: reduce piggy_bank_balance and mark goal completed
      await trx('user_balances').where('user_id', req.user.id).decrement('piggy_bank_balance', goal.current_amount);
      await trx('transactions').insert({ user_id: req.user.id, type: 'transfer', amount: -Number(goal.current_amount), status: 'completed', description: 'Convert piggy to purchase', method: 'piggy_convert' });
      await trx('piggy_banks').where({ id }).update({ status: 'completed', updated_at: new Date() });
      return { ok: true, converted: Number(goal.current_amount) };
    });

    if (!result.ok) return res.status(result.code).json({ success: false, message: result.message });
    return res.json({ success: true, message: 'Piggy converted', data: { amount: result.converted } });
  } catch (e) {
    console.error('piggy-bank/convert error:', e);
    return res.status(500).json({ success: false, message: 'Failed to convert piggy bank' });
  }
});

module.exports = router;


