const express = require('express');
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const db = require('../config/database');

const router = express.Router();

// Get feature settings
router.get('/settings', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const settings = await db('app_configurations')
      .select('config_key', 'config_value', 'config_type')
      .whereIn('config_key', [
        'enable_investments',
        'enable_marketplace',
        'enable_installments',
        'enable_piggy_bank',
        'enable_transfers',
        'enable_budgeting',
        'enable_financial_health',
        'enable_notifications',
        'enable_security_features',
        'enable_reports'
      ]);

    const formattedSettings = {};
    settings.forEach(setting => {
      let value = setting.config_value;
      if (setting.config_type === 'boolean') {
        value = value === 'true';
      }
      formattedSettings[setting.config_key] = value;
    });

    // Default features if not found in database
    const defaultFeatures = {
      enable_investments: true,
      enable_marketplace: true,
      enable_installments: true,
      enable_piggy_bank: true,
      enable_transfers: true,
      enable_budgeting: true,
      enable_financial_health: true,
      enable_notifications: true,
      enable_security_features: true,
      enable_reports: true
    };

    const finalSettings = { ...defaultFeatures, ...formattedSettings };

    res.json({
      success: true,
      data: finalSettings
    });
  } catch (error) {
    console.error('Get feature settings error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch feature settings'
    });
  }
});

// Update feature settings
router.put('/settings', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { features } = req.body;

    // Validate feature dependencies
    const validationResult = validateFeatureDependencies(features);
    if (!validationResult.valid) {
      return res.status(400).json({
        success: false,
        message: validationResult.message
      });
    }

    // Update features in database
    for (const [key, value] of Object.entries(features)) {
      await db('app_configurations')
        .where('config_key', key)
        .update({
          config_value: String(value),
          updated_at: new Date()
        });
    }

    // Log feature changes
    await logFeatureChanges(req.user.id, features);

    // Send notifications about feature changes
    await notifyFeatureChanges(features);

    res.json({
      success: true,
      message: 'Feature settings updated successfully'
    });
  } catch (error) {
    console.error('Update feature settings error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update feature settings'
    });
  }
});

// Update single feature
router.put('/settings/:featureKey', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { featureKey } = req.params;
    const { enabled } = req.body;

    // Validate feature key
    const validFeatures = [
      'enable_investments',
      'enable_marketplace',
      'enable_installments',
      'enable_piggy_bank',
      'enable_transfers',
      'enable_budgeting',
      'enable_financial_health',
      'enable_notifications',
      'enable_security_features',
      'enable_reports'
    ];

    if (!validFeatures.includes(featureKey)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid feature key'
      });
    }

    // Check dependencies
    const dependencies = getFeatureDependencies(featureKey);
    if (!enabled && dependencies.length > 0) {
      const dependentFeatures = await checkDependentFeatures(dependencies);
      if (dependentFeatures.length > 0) {
        return res.status(400).json({
          success: false,
          message: `Cannot disable ${featureKey} because it has active dependent features: ${dependentFeatures.join(', ')}`,
          dependentFeatures
        });
      }
    }

    // Update feature
    await db('app_configurations')
      .where('config_key', featureKey)
      .update({
        config_value: String(enabled),
        updated_at: new Date()
      });

    // Log feature change
    await logFeatureChange(req.user.id, featureKey, enabled);

    // Send notification
    await notifyFeatureChange(featureKey, enabled);

    res.json({
      success: true,
      message: `Feature ${featureKey} ${enabled ? 'enabled' : 'disabled'} successfully`
    });
  } catch (error) {
    console.error('Update single feature error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update feature'
    });
  }
});

// Get feature status for mobile app
router.get('/status', async (req, res) => {
  try {
    const settings = await db('app_configurations')
      .select('config_key', 'config_value')
      .whereIn('config_key', [
        'enable_investments',
        'enable_marketplace',
        'enable_installments',
        'enable_piggy_bank',
        'enable_transfers',
        'enable_budgeting',
        'enable_financial_health',
        'enable_notifications',
        'enable_security_features',
        'enable_reports'
      ]);

    const featureStatus = {};
    settings.forEach(setting => {
      featureStatus[setting.config_key] = setting.config_value === 'true';
    });

    res.json({
      success: true,
      data: featureStatus
    });
  } catch (error) {
    console.error('Get feature status error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch feature status'
    });
  }
});

// Get feature usage statistics
router.get('/usage', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { period = '30' } = req.query;
    
    const usageStats = await Promise.all([
      // Investment usage
      db('investments')
        .whereRaw('created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)', [period])
        .count('id as count')
        .first(),
      
      // Marketplace usage
      db('marketplace_items')
        .whereRaw('created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)', [period])
        .count('id as count')
        .first(),
      
      // Installment usage
      db('installments')
        .whereRaw('created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)', [period])
        .count('id as count')
        .first(),
      
      // Piggy bank usage
      db('piggy_banks')
        .whereRaw('created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)', [period])
        .count('id as count')
        .first(),
      
      // Transfer usage
      db('transactions')
        .where('type', 'transfer')
        .whereRaw('created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)', [period])
        .count('id as count')
        .first(),
      
      // Budget usage
      db('budgets')
        .whereRaw('created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)', [period])
        .count('id as count')
        .first()
    ]);

    const stats = {
      investments: usageStats[0].count,
      marketplace: usageStats[1].count,
      installments: usageStats[2].count,
      piggy_bank: usageStats[3].count,
      transfers: usageStats[4].count,
      budgeting: usageStats[5].count
    };

    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    console.error('Get feature usage error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch feature usage statistics'
    });
  }
});

// Helper functions
function validateFeatureDependencies(features) {
  const dependencies = {
    'enable_installments': ['enable_marketplace'],
    'enable_piggy_bank': ['enable_marketplace'],
    'enable_financial_health': ['enable_budgeting']
  };

  for (const [feature, deps] of Object.entries(dependencies)) {
    if (features[feature] && !deps.every(dep => features[dep])) {
      return {
        valid: false,
        message: `${feature} requires ${deps.join(' and ')} to be enabled`
      };
    }
  }

  return { valid: true };
}

function getFeatureDependencies(featureKey) {
  const dependencies = {
    'enable_marketplace': ['enable_installments', 'enable_piggy_bank'],
    'enable_budgeting': ['enable_financial_health']
  };

  return dependencies[featureKey] || [];
}

async function checkDependentFeatures(dependencies) {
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

async function logFeatureChanges(adminId, features) {
  const changes = Object.entries(features).map(([key, value]) => ({
    admin_id: adminId,
    feature_key: key,
    new_value: value,
    action: 'update',
    created_at: new Date()
  }));

  await db('feature_change_logs').insert(changes);
}

async function logFeatureChange(adminId, featureKey, enabled) {
  await db('feature_change_logs').insert({
    admin_id: adminId,
    feature_key: featureKey,
    new_value: enabled,
    action: enabled ? 'enable' : 'disable',
    created_at: new Date()
  });
}

async function notifyFeatureChanges(features) {
  const { sendPushNotification } = require('../services/notifications');
  const changedFeatures = Object.entries(features)
    .filter(([key, value]) => !value)
    .map(([key]) => key);
  if (changedFeatures.length > 0) {
    // Broadcast to all users (in real world, target by segments)
    await sendPushNotification(['all'], 'Xususiyatlar o`zgardi', `O`chirilgan: ${changedFeatures.join(', ')}`);
  }
}

async function notifyFeatureChange(featureKey, enabled) {
  const featureNames = {
    'enable_investments': 'Investitsiyalar',
    'enable_marketplace': 'Marketplace',
    'enable_installments': 'Bo\'lib to\'lovlar',
    'enable_piggy_bank': 'Piggy Bank',
    'enable_transfers': 'Pul o\'tkazish',
    'enable_budgeting': 'Byudjet rejalashtirish',
    'enable_financial_health': 'Moliyaviy salomatlik',
    'enable_notifications': 'Xabarnomalar',
    'enable_security_features': 'Xavfsizlik xususiyatlari',
    'enable_reports': 'Hisobotlar'
  };

  const featureName = featureNames[featureKey] || featureKey;
  const message = `${featureName} funksiyasi ${enabled ? 'yoqildi' : 'o'chirildi'}`;
  
  const { sendPushNotification } = require('../services/notifications');
  await sendPushNotification(['all'], 'Xususiyat yangilandi', message);
}

module.exports = router;
