const express = require('express');
const db = require('../config/database');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// POST /api/installments - start an installment plan (basic placeholder)
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { itemId, durationMonths } = req.body;
    if (!itemId || !durationMonths) return res.status(400).json({ success: false, message: 'itemId and durationMonths required' });

    const item = await db('marketplace_items').where({ id: itemId, is_available: true }).first();
    if (!item) return res.status(404).json({ success: false, message: 'Item not found' });

    const monthly = Number(item.price) / Number(durationMonths);
    const [id] = await db('installments').insert({ user_id: req.user.id, item_id: itemId, duration_months: durationMonths, total_amount: item.price, monthly_payment: monthly, status: 'active' });
    return res.status(201).json({ success: true, message: 'Installment created', data: { id } });
  } catch (e) {
    console.error('installments/create error:', e);
    return res.status(500).json({ success: false, message: 'Failed to create installment' });
  }
});

module.exports = router;


