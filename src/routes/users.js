const express = require('express');
const db = require('../config/database');

const router = express.Router();

// Ensure user balance row exists
router.post('/initialize-balance', async (req, res) => {
  try {
    const { userId } = req.body;
    if (!userId) return res.status(400).json({ success: false, message: 'userId is required' });

    const existing = await db('user_balances').where('user_id', userId).first();
    if (!existing) {
      await db('user_balances').insert({ user_id: userId });
    }
    return res.json({ success: true });
  } catch (e) {
    console.error('initialize-balance error:', e);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
});

module.exports = router;


