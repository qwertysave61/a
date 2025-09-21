const express = require('express');

const router = express.Router();

// Simple force-update/version gating
// GET /api/app-version/status?platform=android|ios&current=1.2.3
router.get('/status', (req, res) => {
  const { platform, current } = req.query;

  const minVersions = {
    android: process.env.MIN_ANDROID_VERSION || '1.0.0',
    ios: process.env.MIN_IOS_VERSION || '1.0.0'
  };

  const latestVersions = {
    android: process.env.LATEST_ANDROID_VERSION || '1.0.0',
    ios: process.env.LATEST_IOS_VERSION || '1.0.0'
  };

  if (!platform || !['android', 'ios'].includes(platform)) {
    return res.status(400).json({ success: false, message: 'platform is required: android|ios' });
  }

  const isOutdated = current && compareSemver(current, minVersions[platform]) < 0;
  res.json({
    success: true,
    data: {
      platform,
      current: current || null,
      minSupported: minVersions[platform],
      latest: latestVersions[platform],
      forceUpdate: Boolean(isOutdated)
    }
  });
});

function compareSemver(a, b) {
  const pa = String(a).split('.').map(Number);
  const pb = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    const da = pa[i] || 0;
    const db = pb[i] || 0;
    if (da > db) return 1;
    if (da < db) return -1;
  }
  return 0;
}

module.exports = router;


