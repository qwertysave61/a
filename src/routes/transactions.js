const express = require('express');
const db = require('../config/database');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// POST /api/transactions/transfer
// Fixed commission: 2000 so'm; 100 so'm auto-charity from commission
router.post('/transfer', authenticateToken, async (req, res) => {
  try {
    const { toUserId, amount, description } = req.body;

    if (!toUserId || !amount || Number(amount) <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid toUserId or amount' });
    }

    const fromUserId = req.user.id;
    if (fromUserId === toUserId) {
      return res.status(400).json({ success: false, message: 'Cannot transfer to self' });
    }

    const COMMISSION = 2000;
    const CHARITY_FROM_COMMISSION = 100;
    const TOTAL_DEBIT = Number(amount) + COMMISSION;

    const result = await db.transaction(async (trx) => {
      // Ensure balances exist
      const [fromBalance] = await trx('user_balances').where('user_id', fromUserId);
      const [toBalance] = await trx('user_balances').where('user_id', toUserId);
      if (!fromBalance || !toBalance) {
        throw new Error('User balance not found');
      }

      if (Number(fromBalance.main_balance) < TOTAL_DEBIT) {
        return { ok: false, code: 400, message: 'Insufficient balance' };
      }

      // Debit sender: amount + commission
      await trx('user_balances')
        .where('user_id', fromUserId)
        .decrement('main_balance', TOTAL_DEBIT);

      // Credit receiver: amount
      await trx('user_balances')
        .where('user_id', toUserId)
        .increment('main_balance', amount);

      // Charity pool: increment blocked_balance for system user 0 (or config)
      // For now, record as a transaction with type 'transfer' and method 'charity_allocation'
      // and separately track charity via negative/positive amounts as needed.

      // Record transactions
      const now = new Date();
      await trx('transactions').insert({
        user_id: fromUserId,
        type: 'transfer',
        amount: -Number(amount),
        status: 'completed',
        description: description || 'P2P transfer - sender',
        method: 'internal',
        transfer_type: 'p2p',
        created_at: now
      });

      await trx('transactions').insert({
        user_id: toUserId,
        type: 'transfer',
        amount: Number(amount),
        status: 'completed',
        description: description || 'P2P transfer - receiver',
        method: 'internal',
        transfer_type: 'p2p',
        created_at: now
      });

      await trx('transactions').insert({
        user_id: fromUserId,
        type: 'transfer',
        amount: -COMMISSION,
        status: 'completed',
        description: 'Transfer commission',
        method: 'commission',
        transfer_type: 'p2p',
        created_at: now
      });

      await trx('transactions').insert({
        user_id: fromUserId,
        type: 'transfer',
        amount: -CHARITY_FROM_COMMISSION,
        status: 'completed',
        description: 'Charity allocation from commission',
        method: 'charity',
        transfer_type: 'p2p',
        created_at: now
      });

      return { ok: true };
    });

    if (!result.ok) {
      return res.status(result.code || 400).json({ success: false, message: result.message || 'Transfer failed' });
    }

    return res.json({ success: true, message: 'Transfer completed' });
  } catch (error) {
    console.error('Transfer error:', error);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
});

module.exports = router;


