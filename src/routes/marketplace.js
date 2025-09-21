const express = require('express');
const db = require('../config/database');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// GET /api/marketplace/products - public listing
router.get('/products', async (req, res) => {
  try {
    const { page = 1, limit = 12, category, search } = req.query;
    const offset = (Number(page) - 1) * Number(limit);
    let query = db('marketplace_items').where('is_available', true);
    if (category) query = query.where('category', category);
    if (search) query = query.where(function() { this.where('title', 'like', `%${search}%`).orWhere('description', 'like', `%${search}%`); });
    const [items, total] = await Promise.all([
      query.clone().orderBy('created_at', 'desc').limit(limit).offset(offset),
      query.clone().count('id as count').first()
    ]);
    res.json({ success: true, data: { items, pagination: { total: total.count, page: Number(page), limit: Number(limit) } } });
  } catch (e) {
    console.error('marketplace/products error:', e);
    res.status(500).json({ success: false, message: 'Failed to fetch products' });
  }
});

module.exports = router;

// Cart and checkout endpoints
router.post('/cart/add', authenticateToken, async (req, res) => {
  try {
    const { itemId, quantity = 1 } = req.body;
    const item = await db('marketplace_items').where({ id: itemId, is_available: true }).first();
    if (!item) return res.status(404).json({ success: false, message: 'Item not found' });

    const cart = await ensureCart(req.user.id);
    await db('cart_items').insert({ cart_id: cart.id, item_id: itemId, quantity, price: item.price });
    res.json({ success: true, message: 'Added to cart' });
  } catch (e) {
    console.error('cart/add error:', e);
    res.status(500).json({ success: false, message: 'Failed to add to cart' });
  }
});

router.get('/cart', authenticateToken, async (req, res) => {
  try {
    const cart = await ensureCart(req.user.id);
    const items = await db('cart_items').where({ cart_id: cart.id }).join('marketplace_items', 'cart_items.item_id', 'marketplace_items.id').select('cart_items.*', 'marketplace_items.title');
    res.json({ success: true, data: { cartId: cart.id, items } });
  } catch (e) {
    console.error('cart get error:', e);
    res.status(500).json({ success: false, message: 'Failed to get cart' });
  }
});

router.post('/checkout', authenticateToken, async (req, res) => {
  try {
    const { useInstallment = false, durationMonths } = req.body;
    const cart = await ensureCart(req.user.id);
    const items = await db('cart_items').where({ cart_id: cart.id });
    if (items.length === 0) return res.status(400).json({ success: false, message: 'Cart is empty' });

    const total = items.reduce((s, it) => s + Number(it.price) * Number(it.quantity), 0);
    let installmentId = null;
    if (useInstallment) {
      if (!durationMonths) return res.status(400).json({ success: false, message: 'durationMonths required for installment' });
      const [iid] = await db('installments').insert({ user_id: req.user.id, item_id: items[0].item_id, duration_months: durationMonths, total_amount: total, monthly_payment: total / durationMonths, status: 'active' });
      installmentId = iid;
    }
    const [orderId] = await db('orders').insert({ user_id: req.user.id, total_amount: total, status: useInstallment ? 'pending' : 'paid', installment_id: installmentId });
    for (const it of items) {
      await db('order_items').insert({ order_id: orderId, item_id: it.item_id, quantity: it.quantity, price: it.price });
    }
    await db('cart_items').where({ cart_id: cart.id }).delete();
    res.status(201).json({ success: true, message: 'Order created', data: { orderId, installmentId } });
  } catch (e) {
    console.error('checkout error:', e);
    res.status(500).json({ success: false, message: 'Checkout failed' });
  }
});

async function ensureCart(userId) {
  let cart = await db('carts').where({ user_id: userId }).first();
  if (!cart) {
    const [id] = await db('carts').insert({ user_id: userId });
    cart = { id, user_id: userId };
  }
  return cart;
}


