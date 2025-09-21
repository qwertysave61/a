const express = require('express');
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const db = require('../config/database');

const router = express.Router();

// Get comprehensive financial data
router.get('/data', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const [
      totalBalance,
      monthlyRevenue,
      activeInvestments,
      pendingTransactions,
      transactions,
      investments,
      profitAnnouncements,
      investmentStats,
      revenueChart,
      balanceStats
    ] = await Promise.all([
      // Total balance
      db('user_balances').sum('main_balance as total').first(),
      
      // Monthly revenue
      db('transactions')
        .where('status', 'completed')
        .where('type', 'profit')
        .whereRaw('MONTH(created_at) = MONTH(CURRENT_DATE())')
        .sum('amount as total')
        .first(),
      
      // Active investments
      db('investments').where('status', 'active').count('id as count').first(),
      
      // Pending transactions
      db('transactions').where('status', 'pending').count('id as count').first(),
      
      // Recent transactions
      db('transactions')
        .select('transactions.*', 'users.first_name', 'users.last_name')
        .leftJoin('users', 'transactions.user_id', 'users.id')
        .orderBy('transactions.created_at', 'desc')
        .limit(20),
      
      // Recent investments
      db('investments')
        .select('investments.*', 'users.first_name', 'users.last_name')
        .leftJoin('users', 'investments.user_id', 'users.id')
        .orderBy('investments.created_at', 'desc')
        .limit(10),
      
      // Profit announcements
      db('profit_announcements')
        .orderBy('created_at', 'desc')
        .limit(10),
      
      // Investment statistics
      db('investments')
        .select('type')
        .count('id as count')
        .groupBy('type'),
      
      // Revenue chart data
      db('transactions')
        .select(
          db.raw('MONTH(created_at) as month'),
          db.raw('SUM(amount) as revenue')
        )
        .where('status', 'completed')
        .where('type', 'profit')
        .whereRaw('created_at >= DATE_SUB(NOW(), INTERVAL 6 MONTH)')
        .groupBy('month')
        .orderBy('month'),
      
      // Balance statistics
      db('user_balances')
        .select(
          db.raw('SUM(main_balance) as total_balance'),
          db.raw('SUM(investment_balance) as investment_balance'),
          db.raw('SUM(piggy_bank_balance) as piggy_bank_balance'),
          db.raw('SUM(blocked_balance) as blocked_balance')
        )
        .first()
    ]);

    // Format investment stats for chart
    const investmentStatsFormatted = investmentStats.map(stat => ({
      name: stat.type,
      value: stat.count,
      color: getInvestmentTypeColor(stat.type)
    }));

    // Format revenue chart data
    const revenueChartFormatted = revenueChart.map(item => ({
      month: getMonthName(item.month),
      revenue: item.revenue || 0
    }));

    res.json({
      success: true,
      data: {
        totalBalance: totalBalance.total || 0,
        monthlyRevenue: monthlyRevenue.total || 0,
        activeInvestments: activeInvestments.count,
        pendingTransactions: pendingTransactions.count,
        transactions: transactions.map(t => ({
          ...t,
          user_name: `${t.first_name} ${t.last_name}`
        })),
        investments: investments.map(i => ({
          ...i,
          user_name: `${i.first_name} ${i.last_name}`
        })),
        profitAnnouncements,
        investmentStats: investmentStatsFormatted,
        revenueChart: revenueChartFormatted,
        ...balanceStats
      }
    });
  } catch (error) {
    console.error('Get financial data error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch financial data'
    });
  }
});

// Announce profit
router.post('/profit/announce', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { investmentType, profitPercentage, announcementText, effectiveDate } = req.body;

    // Create profit announcement
    const [announcementId] = await db('profit_announcements').insert({
      investment_type: investmentType,
      profit_percentage: profitPercentage,
      announcement_text: announcementText,
      effective_date: effectiveDate,
      status: 'active',
      created_by: req.user.id,
      created_at: new Date()
    });

    // Update related investments
    await db('investments')
      .where('type', investmentType)
      .where('status', 'active')
      .update({
        actual_return: profitPercentage,
        updated_at: new Date()
      });

    // Send notifications to users
    await sendProfitNotifications(investmentType, profitPercentage, announcementText);

    res.json({
      success: true,
      message: 'Profit announced successfully',
      data: { announcementId }
    });
  } catch (error) {
    console.error('Announce profit error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to announce profit'
    });
  }
});

// Manage transaction
router.post('/transaction', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { userId, type, amount, description, method } = req.body;

    const transaction = await db.transaction(async (trx) => {
      // Create transaction
      const [transactionId] = await trx('transactions').insert({
        user_id: userId,
        type: type,
        amount: amount,
        status: 'pending',
        description: description,
        method: method,
        created_at: new Date()
      });

      // Update balance if needed
      if (type === 'deposit' || type === 'profit') {
        await trx('user_balances')
          .where('user_id', userId)
          .increment('main_balance', amount);
      } else if (type === 'withdrawal') {
        await trx('user_balances')
          .where('user_id', userId)
          .decrement('main_balance', amount);
      }

      return transactionId;
    });

    res.json({
      success: true,
      message: 'Transaction created successfully',
      data: { transactionId: transaction }
    });
  } catch (error) {
    console.error('Manage transaction error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to manage transaction'
    });
  }
});

// Get transactions
router.get('/transactions', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 20, type, status, dateFrom, dateTo } = req.query;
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
        transactions: transactions.map(t => ({
          ...t,
          user_name: `${t.first_name} ${t.last_name}`
        })),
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

// Update transaction status
router.put('/transactions/:id/status', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { status, notes } = req.body;

    await db('transactions')
      .where('id', id)
      .update({
        status: status,
        notes: notes,
        updated_at: new Date()
      });

    res.json({
      success: true,
      message: 'Transaction status updated successfully'
    });
  } catch (error) {
    console.error('Update transaction status error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update transaction status'
    });
  }
});

// Get investments
router.get('/investments', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 20, type, status } = req.query;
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
      query.clone().limit(limit).offset(offset).orderBy('investments.created_at', 'desc'),
      query.clone().count('investments.id as count').first()
    ]);

    res.json({
      success: true,
      data: {
        investments: investments.map(i => ({
          ...i,
          user_name: `${i.first_name} ${i.last_name}`
        })),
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

// Update investment
router.put('/investments/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    await db('investments')
      .where('id', id)
      .update({
        ...updateData,
        updated_at: new Date()
      });

    res.json({
      success: true,
      message: 'Investment updated successfully'
    });
  } catch (error) {
    console.error('Update investment error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update investment'
    });
  }
});

// Get profit announcements
router.get('/profit-announcements', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 20, status } = req.query;
    const offset = (page - 1) * limit;

    let query = db('profit_announcements')
      .select('profit_announcements.*', 'admin_users.username as created_by_name')
      .leftJoin('admin_users', 'profit_announcements.created_by', 'admin_users.id');

    if (status) {
      query = query.where('profit_announcements.status', status);
    }

    const [announcements, total] = await Promise.all([
      query.clone().limit(limit).offset(offset).orderBy('profit_announcements.created_at', 'desc'),
      query.clone().count('profit_announcements.id as count').first()
    ]);

    res.json({
      success: true,
      data: {
        announcements,
        pagination: {
          total: total.count,
          page: parseInt(page),
          limit: parseInt(limit),
          totalPages: Math.ceil(total.count / limit)
        }
      }
    });
  } catch (error) {
    console.error('Get profit announcements error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch profit announcements'
    });
  }
});

// Update profit announcement
router.put('/profit-announcements/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    await db('profit_announcements')
      .where('id', id)
      .update({
        ...updateData,
        updated_at: new Date()
      });

    res.json({
      success: true,
      message: 'Profit announcement updated successfully'
    });
  } catch (error) {
    console.error('Update profit announcement error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update profit announcement'
    });
  }
});

// Send profit announcement
router.post('/profit-announcements/:id/send', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    const announcement = await db('profit_announcements')
      .where('id', id)
      .first();

    if (!announcement) {
      return res.status(404).json({
        success: false,
        message: 'Profit announcement not found'
      });
    }

    // Send notifications to users
    await sendProfitNotifications(
      announcement.investment_type,
      announcement.profit_percentage,
      announcement.announcement_text
    );

    // Update announcement status
    await db('profit_announcements')
      .where('id', id)
      .update({
        status: 'sent',
        sent_at: new Date()
      });

    res.json({
      success: true,
      message: 'Profit announcement sent successfully'
    });
  } catch (error) {
    console.error('Send profit announcement error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to send profit announcement'
    });
  }
});

// Balance management
router.post('/balance/manage', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { userId, operation, amount, description } = req.body;

    const transaction = await db.transaction(async (trx) => {
      // Create transaction record
      const [transactionId] = await trx('transactions').insert({
        user_id: userId,
        type: operation === 'add' ? 'deposit' : operation === 'subtract' ? 'withdrawal' : 'transfer',
        amount: operation === 'subtract' ? -amount : amount,
        status: 'completed',
        description: description,
        method: 'admin',
        created_at: new Date()
      });

      // Update balance
      if (operation === 'add') {
        await trx('user_balances')
          .where('user_id', userId)
          .increment('main_balance', amount);
      } else if (operation === 'subtract') {
        await trx('user_balances')
          .where('user_id', userId)
          .decrement('main_balance', amount);
      }

      return transactionId;
    });

    res.json({
      success: true,
      message: 'Balance managed successfully',
      data: { transactionId: transaction }
    });
  } catch (error) {
    console.error('Manage balance error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to manage balance'
    });
  }
});

// Get balance statistics
router.get('/balance/statistics', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const stats = await db('user_balances')
      .select(
        db.raw('COUNT(*) as total_users'),
        db.raw('SUM(main_balance) as total_main_balance'),
        db.raw('SUM(investment_balance) as total_investment_balance'),
        db.raw('SUM(piggy_bank_balance) as total_piggy_bank_balance'),
        db.raw('SUM(blocked_balance) as total_blocked_balance'),
        db.raw('AVG(main_balance) as average_balance')
      )
      .first();

    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    console.error('Get balance statistics error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch balance statistics'
    });
  }
});

// Generate financial report
router.post('/reports/:type', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { type } = req.params;
    const { dateFrom, dateTo, format = 'json' } = req.body;

    let reportData;

    switch (type) {
      case 'daily':
        reportData = await generateDailyReport(dateFrom);
        break;
      case 'monthly':
        reportData = await generateMonthlyReport(dateFrom, dateTo);
        break;
      case 'yearly':
        reportData = await generateYearlyReport(dateFrom);
        break;
      case 'investment':
        reportData = await generateInvestmentReport(dateFrom, dateTo);
        break;
      default:
        return res.status(400).json({
          success: false,
          message: 'Invalid report type'
        });
    }

    res.json({
      success: true,
      data: reportData
    });
  } catch (error) {
    console.error('Generate report error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate report'
    });
  }
});

// Export report
router.post('/reports/:type/export', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { type } = req.params;
    const { format, ...params } = req.body;

    // Generate report data
    const reportData = await generateReportData(type, params);

    // Export based on format
    if (format === 'pdf') {
      const pdfBuffer = await generatePDFReport(reportData);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${type}-report.pdf"`);
      res.send(pdfBuffer);
    } else if (format === 'excel') {
      const excelBuffer = await generateExcelReport(reportData);
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${type}-report.xlsx"`);
      res.send(excelBuffer);
    } else {
      res.json({
        success: true,
        data: reportData
      });
    }
  } catch (error) {
    console.error('Export report error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to export report'
    });
  }
});

// Helper functions
function getInvestmentTypeColor(type) {
  switch (type) {
    case 'trade': return '#4CAF50';
    case 'real_estate': return '#2196F3';
    case 'business': return '#FF9800';
    default: return '#9E9E9E';
  }
}

function getMonthName(month) {
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
  ];
  return months[month - 1] || 'Unknown';
}

async function sendProfitNotifications(investmentType, profitPercentage, announcementText) {
  const { sendPushNotification, sendSMS } = require('../services/notifications');
  const users = await db('investments')
    .select('users.id', 'users.phone', 'users.first_name')
    .join('users', 'investments.user_id', 'users.id')
    .where('investments.type', investmentType)
    .where('investments.status', 'active');

  const userIds = users.map(u => u.id);
  const phones = users.map(u => u.phone).filter(Boolean);
  const title = `Foyda e'lon qilindi: ${profitPercentage}%`;
  const body = announcementText || `Investitsiya turi: ${investmentType}`;
  await sendPushNotification(userIds, title, body, { investmentType, profitPercentage });
  if (phones.length) await sendSMS(phones, `${title}. ${body}`);
}

async function generateDailyReport(date) {
  return await db('transactions')
    .select(
      db.raw('COUNT(*) as total_transactions'),
      db.raw('SUM(CASE WHEN amount > 0 THEN amount ELSE 0 END) as total_income'),
      db.raw('SUM(CASE WHEN amount < 0 THEN ABS(amount) ELSE 0 END) as total_expenses'),
      db.raw('COUNT(CASE WHEN type = "investment" THEN 1 END) as investment_count')
    )
    .whereRaw('DATE(created_at) = ?', [date])
    .first();
}

async function generateMonthlyReport(dateFrom, dateTo) {
  return await db('transactions')
    .select(
      db.raw('COUNT(*) as total_transactions'),
      db.raw('SUM(CASE WHEN amount > 0 THEN amount ELSE 0 END) as total_income'),
      db.raw('SUM(CASE WHEN amount < 0 THEN ABS(amount) ELSE 0 END) as total_expenses'),
      db.raw('AVG(amount) as average_transaction'),
      db.raw('COUNT(DISTINCT user_id) as active_users')
    )
    .whereBetween('created_at', [dateFrom, dateTo])
    .first();
}

async function generateYearlyReport(year) {
  return await db('transactions')
    .select(
      db.raw('COUNT(*) as total_transactions'),
      db.raw('SUM(CASE WHEN amount > 0 THEN amount ELSE 0 END) as total_income'),
      db.raw('SUM(CASE WHEN amount < 0 THEN ABS(amount) ELSE 0 END) as total_expenses'),
      db.raw('COUNT(DISTINCT user_id) as active_users')
    )
    .whereRaw('YEAR(created_at) = ?', [year])
    .first();
}

async function generateInvestmentReport(dateFrom, dateTo) {
  return await db('investments')
    .select(
      db.raw('COUNT(*) as total_investments'),
      db.raw('SUM(amount) as total_invested'),
      db.raw('AVG(expected_return) as average_return'),
      db.raw('COUNT(CASE WHEN status = "active" THEN 1 END) as active_investments'),
      db.raw('COUNT(CASE WHEN status = "completed" THEN 1 END) as completed_investments')
    )
    .whereBetween('created_at', [dateFrom, dateTo])
    .first();
}

async function generateReportData(type, params) {
  // Implementation depends on report type
  return {};
}

async function generatePDFReport(data) {
  // Implementation for PDF generation
  return Buffer.from('PDF content');
}

async function generateExcelReport(data) {
  // Implementation for Excel generation
  return Buffer.from('Excel content');
}

module.exports = router;
