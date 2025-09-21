const express = require('express');
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const db = require('../config/database');

const router = express.Router();

// Get sub-feature settings
router.get('/settings', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const settings = await db('app_configurations')
      .select('config_key', 'config_value', 'config_type')
      .where('config_key', 'like', 'sub_feature_%');

    const formattedSettings = {};
    settings.forEach(setting => {
      let value = setting.config_value;
      if (setting.config_type === 'boolean') {
        value = value === 'true';
      }
      formattedSettings[setting.config_key] = value;
    });

    // Default sub-features if not found in database
    const defaultSubFeatures = {
      // Marketplace Sub-Features
      'sub_feature_marketplace_categories': true,
      'sub_feature_marketplace_business': true,
      'sub_feature_marketplace_real_estate': true,
      'sub_feature_marketplace_agriculture': true,
      'sub_feature_marketplace_technology': true,
      'sub_feature_marketplace_health': true,
      'sub_feature_marketplace_education': true,
      'sub_feature_marketplace_sports': true,
      'sub_feature_marketplace_travel': true,
      'sub_feature_marketplace_food': true,
      'sub_feature_marketplace_fashion': true,
      'sub_feature_marketplace_electronics': true,
      'sub_feature_marketplace_home': true,
      'sub_feature_marketplace_car': true,

      // Investment Sub-Features
      'sub_feature_investment_categories': true,
      'sub_feature_investment_mudoraba': true,
      'sub_feature_investment_musharaka': true,
      'sub_feature_investment_ijara': true,
      'sub_feature_investment_salam': true,
      'sub_feature_investment_istisna': true,

      // Installment Sub-Features
      'sub_feature_installment_categories': true,
      'sub_feature_installment_3_months': true,
      'sub_feature_installment_6_months': true,
      'sub_feature_installment_12_months': true,
      'sub_feature_installment_24_months': true,

      // Piggy Bank Sub-Features
      'sub_feature_piggy_bank_categories': true,
      'sub_feature_piggy_bank_short_term': true,
      'sub_feature_piggy_bank_medium_term': true,
      'sub_feature_piggy_bank_long_term': true,

      // Transfer Sub-Features
      'sub_feature_transfer_categories': true,
      'sub_feature_transfer_instant': true,
      'sub_feature_transfer_scheduled': true,
      'sub_feature_transfer_recurring': true,

      // Budgeting Sub-Features
      'sub_feature_budgeting_categories': true,
      'sub_feature_budgeting_monthly': true,
      'sub_feature_budgeting_yearly': true,
      'sub_feature_budgeting_category_based': true,

      // Financial Health Sub-Features
      'sub_feature_financial_health_categories': true,
      'sub_feature_financial_health_score': true,
      'sub_feature_financial_health_recommendations': true,
      'sub_feature_financial_health_goals': true,

      // Reports Sub-Features
      'sub_feature_reports_categories': true,
      'sub_feature_reports_daily': true,
      'sub_feature_reports_monthly': true,
      'sub_feature_reports_yearly': true,
      'sub_feature_reports_custom': true,

      // Notifications Sub-Features
      'sub_feature_notifications_categories': true,
      'sub_feature_notifications_push': true,
      'sub_feature_notifications_sms': true,
      'sub_feature_notifications_email': true,

      // Security Sub-Features
      'sub_feature_security_categories': true,
      'sub_feature_security_2fa': true,
      'sub_feature_security_biometric': true,
      'sub_feature_security_pin': true
    };

    const finalSettings = { ...defaultSubFeatures, ...formattedSettings };

    res.json({
      success: true,
      data: finalSettings
    });
  } catch (error) {
    console.error('Get sub-feature settings error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch sub-feature settings'
    });
  }
});

// Update sub-feature settings
router.put('/settings', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { subFeatures } = req.body;

    // Validate sub-feature dependencies
    const validationResult = validateSubFeatureDependencies(subFeatures);
    if (!validationResult.valid) {
      return res.status(400).json({
        success: false,
        message: validationResult.message
      });
    }

    // Update sub-features in database
    for (const [key, value] of Object.entries(subFeatures)) {
      await db('app_configurations')
        .where('config_key', key)
        .update({
          config_value: String(value),
          updated_at: new Date()
        });
    }

    // Log sub-feature changes
    await logSubFeatureChanges(req.user.id, subFeatures);

    // Send notifications about sub-feature changes
    await notifySubFeatureChanges(subFeatures);

    res.json({
      success: true,
      message: 'Sub-feature settings updated successfully'
    });
  } catch (error) {
    console.error('Update sub-feature settings error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update sub-feature settings'
    });
  }
});

// Update single sub-feature
router.put('/settings/:subFeatureKey', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { subFeatureKey } = req.params;
    const { enabled } = req.body;

    // Validate sub-feature key
    const validSubFeatures = [
      // Marketplace
      'sub_feature_marketplace_categories',
      'sub_feature_marketplace_business',
      'sub_feature_marketplace_real_estate',
      'sub_feature_marketplace_agriculture',
      'sub_feature_marketplace_technology',
      'sub_feature_marketplace_health',
      'sub_feature_marketplace_education',
      'sub_feature_marketplace_sports',
      'sub_feature_marketplace_travel',
      'sub_feature_marketplace_food',
      'sub_feature_marketplace_fashion',
      'sub_feature_marketplace_electronics',
      'sub_feature_marketplace_home',
      'sub_feature_marketplace_car',
      
      // Investment
      'sub_feature_investment_categories',
      'sub_feature_investment_mudoraba',
      'sub_feature_investment_musharaka',
      'sub_feature_investment_ijara',
      'sub_feature_investment_salam',
      'sub_feature_investment_istisna',
      
      // Installment
      'sub_feature_installment_categories',
      'sub_feature_installment_3_months',
      'sub_feature_installment_6_months',
      'sub_feature_installment_12_months',
      'sub_feature_installment_24_months',
      
      // Piggy Bank
      'sub_feature_piggy_bank_categories',
      'sub_feature_piggy_bank_short_term',
      'sub_feature_piggy_bank_medium_term',
      'sub_feature_piggy_bank_long_term',
      
      // Transfer
      'sub_feature_transfer_categories',
      'sub_feature_transfer_instant',
      'sub_feature_transfer_scheduled',
      'sub_feature_transfer_recurring',
      
      // Budgeting
      'sub_feature_budgeting_categories',
      'sub_feature_budgeting_monthly',
      'sub_feature_budgeting_yearly',
      'sub_feature_budgeting_category_based',
      
      // Financial Health
      'sub_feature_financial_health_categories',
      'sub_feature_financial_health_score',
      'sub_feature_financial_health_recommendations',
      'sub_feature_financial_health_goals',
      
      // Reports
      'sub_feature_reports_categories',
      'sub_feature_reports_daily',
      'sub_feature_reports_monthly',
      'sub_feature_reports_yearly',
      'sub_feature_reports_custom',
      
      // Notifications
      'sub_feature_notifications_categories',
      'sub_feature_notifications_push',
      'sub_feature_notifications_sms',
      'sub_feature_notifications_email',
      
      // Security
      'sub_feature_security_categories',
      'sub_feature_security_2fa',
      'sub_feature_security_biometric',
      'sub_feature_security_pin'
    ];

    if (!validSubFeatures.includes(subFeatureKey)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid sub-feature key'
      });
    }

    // Check dependencies
    const dependencies = getSubFeatureDependencies(subFeatureKey);
    if (!enabled && dependencies.length > 0) {
      const dependentFeatures = await checkDependentSubFeatures(dependencies);
      if (dependentFeatures.length > 0) {
        return res.status(400).json({
          success: false,
          message: `Cannot disable ${subFeatureKey} because it has active dependent features: ${dependentFeatures.join(', ')}`,
          dependentFeatures
        });
      }
    }

    // Update sub-feature
    await db('app_configurations')
      .where('config_key', subFeatureKey)
      .update({
        config_value: String(enabled),
        updated_at: new Date()
      });

    // Log sub-feature change
    await logSubFeatureChange(req.user.id, subFeatureKey, enabled);

    // Send notification
    await notifySubFeatureChange(subFeatureKey, enabled);

    res.json({
      success: true,
      message: `Sub-feature ${subFeatureKey} ${enabled ? 'enabled' : 'disabled'} successfully`
    });
  } catch (error) {
    console.error('Update single sub-feature error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update sub-feature'
    });
  }
});

// Get sub-feature status for mobile app
router.get('/status', async (req, res) => {
  try {
    const settings = await db('app_configurations')
      .select('config_key', 'config_value')
      .where('config_key', 'like', 'sub_feature_%');

    const subFeatureStatus = {};
    settings.forEach(setting => {
      subFeatureStatus[setting.config_key] = setting.config_value === 'true';
    });

    res.json({
      success: true,
      data: subFeatureStatus
    });
  } catch (error) {
    console.error('Get sub-feature status error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch sub-feature status'
    });
  }
});

// Get sub-feature usage statistics
router.get('/usage', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { period = '30' } = req.query;
    
    const usageStats = await Promise.all([
      // Marketplace usage by category
      db('marketplace_items')
        .whereRaw('created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)', [period])
        .select('category')
        .count('id as count')
        .groupBy('category'),
      
      // Investment usage by type
      db('investments')
        .whereRaw('created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)', [period])
        .select('type')
        .count('id as count')
        .groupBy('type'),
      
      // Installment usage by duration
      db('installments')
        .whereRaw('created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)', [period])
        .select('duration_months')
        .count('id as count')
        .groupBy('duration_months'),
      
      // Transfer usage by type
      db('transactions')
        .where('type', 'transfer')
        .whereRaw('created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)', [period])
        .select('transfer_type')
        .count('id as count')
        .groupBy('transfer_type')
    ]);

    const stats = {
      marketplace: usageStats[0],
      investments: usageStats[1],
      installments: usageStats[2],
      transfers: usageStats[3]
    };

    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    console.error('Get sub-feature usage error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch sub-feature usage statistics'
    });
  }
});

// Helper functions
function validateSubFeatureDependencies(subFeatures) {
  const dependencies = {
    'sub_feature_marketplace_categories': ['sub_feature_marketplace_business', 'sub_feature_marketplace_real_estate'],
    'sub_feature_investment_categories': ['sub_feature_investment_mudoraba', 'sub_feature_investment_musharaka'],
    'sub_feature_installment_categories': ['sub_feature_installment_3_months', 'sub_feature_installment_6_months'],
    'sub_feature_piggy_bank_categories': ['sub_feature_piggy_bank_short_term', 'sub_feature_piggy_bank_medium_term'],
    'sub_feature_transfer_categories': ['sub_feature_transfer_instant', 'sub_feature_transfer_scheduled'],
    'sub_feature_budgeting_categories': ['sub_feature_budgeting_monthly', 'sub_feature_budgeting_yearly'],
    'sub_feature_financial_health_categories': ['sub_feature_financial_health_score', 'sub_feature_financial_health_recommendations'],
    'sub_feature_reports_categories': ['sub_feature_reports_daily', 'sub_feature_reports_monthly'],
    'sub_feature_notifications_categories': ['sub_feature_notifications_push', 'sub_feature_notifications_sms'],
    'sub_feature_security_categories': ['sub_feature_security_2fa', 'sub_feature_security_biometric']
  };

  for (const [subFeature, deps] of Object.entries(dependencies)) {
    if (subFeatures[subFeature] && !deps.every(dep => subFeatures[dep])) {
      return {
        valid: false,
        message: `${subFeature} requires ${deps.join(' and ')} to be enabled`
      };
    }
  }

  return { valid: true };
}

function getSubFeatureDependencies(subFeatureKey) {
  const dependencies = {
    'sub_feature_marketplace_categories': ['sub_feature_marketplace_business', 'sub_feature_marketplace_real_estate'],
    'sub_feature_investment_categories': ['sub_feature_investment_mudoraba', 'sub_feature_investment_musharaka'],
    'sub_feature_installment_categories': ['sub_feature_installment_3_months', 'sub_feature_installment_6_months'],
    'sub_feature_piggy_bank_categories': ['sub_feature_piggy_bank_short_term', 'sub_feature_piggy_bank_medium_term'],
    'sub_feature_transfer_categories': ['sub_feature_transfer_instant', 'sub_feature_transfer_scheduled'],
    'sub_feature_budgeting_categories': ['sub_feature_budgeting_monthly', 'sub_feature_budgeting_yearly'],
    'sub_feature_financial_health_categories': ['sub_feature_financial_health_score', 'sub_feature_financial_health_recommendations'],
    'sub_feature_reports_categories': ['sub_feature_reports_daily', 'sub_feature_reports_monthly'],
    'sub_feature_notifications_categories': ['sub_feature_notifications_push', 'sub_feature_notifications_sms'],
    'sub_feature_security_categories': ['sub_feature_security_2fa', 'sub_feature_security_biometric']
  };

  return dependencies[subFeatureKey] || [];
}

async function checkDependentSubFeatures(dependencies) {
  const activeFeatures = [];
  
  for (const dep of dependencies) {
    const setting = await db('app_configurations')
      .where('config_key', dep)
      .first();
    
    if (setting && setting.config_value === 'true') {
      activeFeatures.push(dep);
    }
  }
  
  return activeFeatures;
}

async function logSubFeatureChanges(adminId, subFeatures) {
  const changes = Object.entries(subFeatures).map(([key, value]) => ({
    admin_id: adminId,
    sub_feature_key: key,
    new_value: value,
    action: 'update',
    created_at: new Date()
  }));

  await db('sub_feature_change_logs').insert(changes);
}

async function logSubFeatureChange(adminId, subFeatureKey, enabled) {
  await db('sub_feature_change_logs').insert({
    admin_id: adminId,
    sub_feature_key: subFeatureKey,
    new_value: enabled,
    action: enabled ? 'enable' : 'disable',
    created_at: new Date()
  });
}

async function notifySubFeatureChanges(subFeatures) {
  // Send notifications to users about sub-feature changes
  const changedSubFeatures = Object.entries(subFeatures)
    .filter(([key, value]) => {
      // Only notify about disabled sub-features
      return !value;
    })
    .map(([key]) => key);

  if (changedSubFeatures.length > 0) {
    // Send push notifications
    console.log(`Sub-features disabled: ${changedSubFeatures.join(', ')}`);
    // Implement actual notification sending logic here
  }
}

async function notifySubFeatureChange(subFeatureKey, enabled) {
  const subFeatureNames = {
    'sub_feature_marketplace_categories': 'Marketplace Kategoriyalari',
    'sub_feature_marketplace_business': 'Biznes Mahsulotlari',
    'sub_feature_marketplace_real_estate': 'Ko\'chmas Mulk',
    'sub_feature_marketplace_agriculture': 'Qishloq Xo\'jaligi',
    'sub_feature_marketplace_technology': 'Texnologiya',
    'sub_feature_marketplace_health': 'Salomatlik',
    'sub_feature_marketplace_education': 'Ta\'lim',
    'sub_feature_marketplace_sports': 'Sport',
    'sub_feature_marketplace_travel': 'Sayohat',
    'sub_feature_marketplace_food': 'Oziq-ovqat',
    'sub_feature_marketplace_fashion': 'Moda',
    'sub_feature_marketplace_electronics': 'Elektronika',
    'sub_feature_marketplace_home': 'Uy-ro\'zg\'or',
    'sub_feature_marketplace_car': 'Avtomobil',
    'sub_feature_investment_categories': 'Investitsiya Kategoriyalari',
    'sub_feature_investment_mudoraba': 'Mudoraba',
    'sub_feature_investment_musharaka': 'Musharaka',
    'sub_feature_investment_ijara': 'Ijara',
    'sub_feature_investment_salam': 'Salam',
    'sub_feature_investment_istisna': 'Istisna',
    'sub_feature_installment_categories': 'Bo\'lib To\'lov Kategoriyalari',
    'sub_feature_installment_3_months': '3 Oylik Bo\'lib To\'lov',
    'sub_feature_installment_6_months': '6 Oylik Bo\'lib To\'lov',
    'sub_feature_installment_12_months': '12 Oylik Bo\'lib To\'lov',
    'sub_feature_installment_24_months': '24 Oylik Bo\'lib To\'lov',
    'sub_feature_piggy_bank_categories': 'Piggy Bank Kategoriyalari',
    'sub_feature_piggy_bank_short_term': 'Qisqa Muddatli Kumbara',
    'sub_feature_piggy_bank_medium_term': 'O\'rta Muddatli Kumbara',
    'sub_feature_piggy_bank_long_term': 'Uzoq Muddatli Kumbara',
    'sub_feature_transfer_categories': 'Pul O\'tkazish Kategoriyalari',
    'sub_feature_transfer_instant': 'Darhol Pul O\'tkazish',
    'sub_feature_transfer_scheduled': 'Rejalashtirilgan Pul O\'tkazish',
    'sub_feature_transfer_recurring': 'Takroriy Pul O\'tkazish',
    'sub_feature_budgeting_categories': 'Byudjet Kategoriyalari',
    'sub_feature_budgeting_monthly': 'Oylik Byudjet',
    'sub_feature_budgeting_yearly': 'Yillik Byudjet',
    'sub_feature_budgeting_category_based': 'Kategoriya Asosida Byudjet',
    'sub_feature_financial_health_categories': 'Moliyaviy Salomatlik Kategoriyalari',
    'sub_feature_financial_health_score': 'Moliyaviy Salomatlik Balli',
    'sub_feature_financial_health_recommendations': 'Moliyaviy Tavsiyalar',
    'sub_feature_financial_health_goals': 'Moliyaviy Maqsadlar',
    'sub_feature_reports_categories': 'Hisobot Kategoriyalari',
    'sub_feature_reports_daily': 'Kunlik Hisobot',
    'sub_feature_reports_monthly': 'Oylik Hisobot',
    'sub_feature_reports_yearly': 'Yillik Hisobot',
    'sub_feature_reports_custom': 'Maxsus Hisobot',
    'sub_feature_notifications_categories': 'Xabarnoma Kategoriyalari',
    'sub_feature_notifications_push': 'Push Xabarnomalar',
    'sub_feature_notifications_sms': 'SMS Xabarnomalar',
    'sub_feature_notifications_email': 'Email Xabarnomalar',
    'sub_feature_security_categories': 'Xavfsizlik Kategoriyalari',
    'sub_feature_security_2fa': 'Ikki Bosqichli Autentifikatsiya',
    'sub_feature_security_biometric': 'Biometrik Autentifikatsiya',
    'sub_feature_security_pin': 'PIN Kod'
  };

  const subFeatureName = subFeatureNames[subFeatureKey] || subFeatureKey;
  const message = `${subFeatureName} ichki funksiyasi ${enabled ? 'yoqildi' : 'o'chirildi'}`;
  
  console.log(`Sub-feature notification: ${message}`);
  // Implement actual notification sending logic here
}

module.exports = router;
