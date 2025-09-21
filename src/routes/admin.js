const express = require('express');
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const db = require('../config/database');

const router = express.Router();

// Admin authentication
router.post('/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    // Find admin user
    const admin = await db('admin_users')
      .where({ username, is_active: true })
      .first();

    if (!admin) {
      return res.status(401).json({
        success: false,
        message: 'Invalid username or password'
      });
    }

    // Verify password
    const bcrypt = require('bcryptjs');
    const isPasswordValid = await bcrypt.compare(password, admin.password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid username or password'
      });
    }

    // Generate JWT token
    const jwt = require('jsonwebtoken');
    const token = jwt.sign(
      { userId: admin.id, username: admin.username, role: admin.role },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    // Update last login
    await db('admin_users')
      .where({ id: admin.id })
      .update({ last_login: new Date() });

    // Remove password from response
    const { password: _, ...adminWithoutPassword } = admin;

    res.json({
      success: true,
      message: 'Login successful',
      data: {
        user: adminWithoutPassword,
        token
      }
    });
  } catch (error) {
    console.error('Admin login error:', error);
    res.status(500).json({
      success: false,
      message: 'Login failed'
    });
  }
});

// Dashboard stats
router.get('/dashboard/stats', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const stats = await Promise.all([
      // Total users
      db('users').count('id as count').first(),
      
      // Active investments
      db('investments').where('status', 'active').count('id as count').first(),
      
      // Total transactions
      db('transactions').count('id as count').first(),
      
      // Monthly revenue
      db('transactions')
        .where('status', 'completed')
        .where('type', 'investment')
        .whereRaw('MONTH(created_at) = MONTH(CURRENT_DATE())')
        .sum('amount as total')
        .first(),
      
      // Pending installments
      db('installments').where('status', 'active').count('id as count').first(),
      
      // Marketplace items
      db('marketplace_items').where('is_available', true).count('id as count').first()
    ]);

    const [
      totalUsers,
      activeInvestments,
      totalTransactions,
      monthlyRevenue,
      pendingInstallments,
      marketplaceItems
    ] = stats;

    // Recent transactions
    const recentTransactions = await db('transactions')
      .select('*')
      .orderBy('created_at', 'desc')
      .limit(10);

    // Top investments
    const topInvestments = await db('investments')
      .select('*')
      .orderBy('amount', 'desc')
      .limit(5);

    res.json({
      success: true,
      data: {
        stats: {
          totalUsers: totalUsers.count,
          activeInvestments: activeInvestments.count,
          totalTransactions: totalTransactions.count,
          monthlyRevenue: monthlyRevenue.total || 0,
          pendingInstallments: pendingInstallments.count,
          marketplaceItems: marketplaceItems.count
        },
        recentTransactions,
        topInvestments
      }
    });
  } catch (error) {
    console.error('Dashboard stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch dashboard stats'
    });
  }
});

// Users management
router.get('/users', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, search, status } = req.query;
    const offset = (page - 1) * limit;

    let query = db('users').select('*');

    if (search) {
      query = query.where(function() {
        this.where('first_name', 'like', `%${search}%`)
            .orWhere('last_name', 'like', `%${search}%`)
            .orWhere('phone', 'like', `%${search}%`)
            .orWhere('email', 'like', `%${search}%`);
      });
    }

    if (status) {
      query = query.where('is_active', status === 'active');
    }

    const [users, total] = await Promise.all([
      query.clone().limit(limit).offset(offset),
      query.clone().count('id as count').first()
    ]);

    res.json({
      success: true,
      data: {
        users,
        pagination: {
          total: total.count,
          page: parseInt(page),
          limit: parseInt(limit),
          totalPages: Math.ceil(total.count / limit)
        }
      }
    });
  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch users'
    });
  }
});

// Investments management
router.get('/investments', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, type, status } = req.query;
    const offset = (page - 1) * limit;

    let query = db('investments')
      .select('investments.*', 'users.first_name', 'users.last_name', 'users.phone')
      .leftJoin('users', 'investments.user_id', 'users.id');

    if (type) {
      query = query.where('investments.type', type);
    }

    if (status) {
      query = query.where('investments.status', status);
    }

    const [investments, total] = await Promise.all([
      query.clone().limit(limit).offset(offset),
      query.clone().count('investments.id as count').first()
    ]);

    res.json({
      success: true,
      data: {
        investments,
        pagination: {
          total: total.count,
          page: parseInt(page),
          limit: parseInt(limit),
          totalPages: Math.ceil(total.count / limit)
        }
      }
    });
  } catch (error) {
    console.error('Get investments error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch investments'
    });
  }
});

// Marketplace management
router.get('/marketplace/products', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, category, search } = req.query;
    const offset = (page - 1) * limit;

    let query = db('marketplace_items').select('*');

    if (category) {
      query = query.where('category', category);
    }

    if (search) {
      query = query.where(function() {
        this.where('title', 'like', `%${search}%`)
            .orWhere('description', 'like', `%${search}%`);
      });
    }

    const [products, total] = await Promise.all([
      query.clone().limit(limit).offset(offset),
      query.clone().count('id as count').first()
    ]);

    res.json({
      success: true,
      data: {
        products,
        pagination: {
          total: total.count,
          page: parseInt(page),
          limit: parseInt(limit),
          totalPages: Math.ceil(total.count / limit)
        }
      }
    });
  } catch (error) {
    console.error('Get products error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch products'
    });
  }
});

// Installments management
router.get('/installments', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, status } = req.query;
    const offset = (page - 1) * limit;

    let query = db('installments')
      .select('installments.*', 'users.first_name', 'users.last_name', 'users.phone', 'marketplace_items.title as product_title')
      .leftJoin('users', 'installments.user_id', 'users.id')
      .leftJoin('marketplace_items', 'installments.item_id', 'marketplace_items.id');

    if (status) {
      query = query.where('installments.status', status);
    }

    const [installments, total] = await Promise.all([
      query.clone().limit(limit).offset(offset),
      query.clone().count('installments.id as count').first()
    ]);

    res.json({
      success: true,
      data: {
        installments,
        pagination: {
          total: total.count,
          page: parseInt(page),
          limit: parseInt(limit),
          totalPages: Math.ceil(total.count / limit)
        }
      }
    });
  } catch (error) {
    console.error('Get installments error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch installments'
    });
  }
});

// Transactions management
router.get('/transactions', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, type, status, dateFrom, dateTo } = req.query;
    const offset = (page - 1) * limit;

    let query = db('transactions')
      .select('transactions.*', 'users.first_name', 'users.last_name', 'users.phone')
      .leftJoin('users', 'transactions.user_id', 'users.id');

    if (type) {
      query = query.where('transactions.type', type);
    }

    if (status) {
      query = query.where('transactions.status', status);
    }

    if (dateFrom) {
      query = query.where('transactions.created_at', '>=', dateFrom);
    }

    if (dateTo) {
      query = query.where('transactions.created_at', '<=', dateTo);
    }

    const [transactions, total] = await Promise.all([
      query.clone().limit(limit).offset(offset).orderBy('transactions.created_at', 'desc'),
      query.clone().count('transactions.id as count').first()
    ]);

    res.json({
      success: true,
      data: {
        transactions,
        pagination: {
          total: total.count,
          page: parseInt(page),
          limit: parseInt(limit),
          totalPages: Math.ceil(total.count / limit)
        }
      }
    });
  } catch (error) {
    console.error('Get transactions error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch transactions'
    });
  }
});

// Settings management
router.get('/settings', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const settings = await db('app_configurations')
      .select('config_key', 'config_value', 'config_type')
      .where('is_editable', true);

    const formattedSettings = {};
    settings.forEach(setting => {
      let value = setting.config_value;
      if (setting.config_type === 'number') {
        value = parseFloat(value);
      } else if (setting.config_type === 'boolean') {
        value = value === 'true';
      } else if (setting.config_type === 'json') {
        value = JSON.parse(value);
      }
      formattedSettings[setting.config_key] = value;
    });

    res.json({
      success: true,
      data: formattedSettings
    });
  } catch (error) {
    console.error('Get settings error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch settings'
    });
  }
});

router.put('/settings', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { settings } = req.body;

    for (const [key, value] of Object.entries(settings)) {
      await db('app_configurations')
        .where('config_key', key)
        .where('is_editable', true)
        .update({
          config_value: typeof value === 'object' ? JSON.stringify(value) : String(value),
          updated_at: new Date()
        });
    }

    res.json({
      success: true,
      message: 'Settings updated successfully'
    });
  } catch (error) {
    console.error('Update settings error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update settings'
    });
  }
});

// Reports
router.get('/reports/daily', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { date } = req.query;
    const targetDate = date || new Date().toISOString().split('T')[0];

    const report = await db('transactions')
      .select(
        db.raw('COUNT(*) as total_transactions'),
        db.raw('SUM(amount) as total_amount'),
        db.raw('AVG(amount) as average_amount')
      )
      .whereRaw('DATE(created_at) = ?', [targetDate])
      .first();

    res.json({
      success: true,
      data: report
    });
  } catch (error) {
    console.error('Daily report error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate daily report'
    });
  }
});

module.exports = router;
