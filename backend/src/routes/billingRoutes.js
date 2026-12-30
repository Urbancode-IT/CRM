const express = require('express');
const {
  getPaymentProviders,
  listPlans,
  getSubscription,
  createCheckout,
  confirmPayment,
  razorpayWebhook,
  cashfreeWebhook,
  cancelSubscription,
  validateCoupon,
} = require('../controllers/billingController');
const { protect, requireTenant, requireRole } = require('../middleware/auth');

const { requirePermission } = require('../middleware/permissions');

const router = express.Router();

router.post('/webhook/razorpay', razorpayWebhook);
router.post('/webhook/cashfree', cashfreeWebhook);
router.get('/providers', protect, getPaymentProviders);
router.get('/plans', protect, listPlans);
router.get('/subscription', protect, requireTenant, getSubscription);
router.post('/coupon', protect, requireTenant, requireRole('owner', 'admin'), requirePermission('billing.manage'), validateCoupon);
router.post('/checkout', protect, requireTenant, requireRole('owner', 'admin'), requirePermission('billing.manage'), createCheckout);
router.post('/confirm', protect, requireTenant, requireRole('owner', 'admin'), requirePermission('billing.manage'), confirmPayment);
router.post('/cancel', protect, requireTenant, requireRole('owner'), cancelSubscription);

module.exports = router;
