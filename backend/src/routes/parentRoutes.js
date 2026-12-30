const express = require('express');
const {
  requestAccess,
  verifyAccess,
  parentDashboard,
} = require('../controllers/parentController');

const { authLimiter, otpLimiter } = require('../middleware/rateLimit');

const router = express.Router();

router.post('/request', otpLimiter, requestAccess);
router.post('/verify', authLimiter, verifyAccess);
router.get('/dashboard', parentDashboard);

module.exports = router;
