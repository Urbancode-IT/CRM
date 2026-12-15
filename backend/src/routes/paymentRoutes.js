const express = require('express');
const {
  getPayments,
  createPayment,
  markPaid,
  updatePayment,
  deletePayment,
  getReceipt,
  bulkMarkPaid,
  bulkRemind,
  getFeeCollectionSettings,
  updateFeeCollectionSettings,
  sendPayLink,
  getFamilyDues,
} = require('../controllers/paymentController');
const { protect, requireTenant, requireRole, requireActiveSubscription } = require('../middleware/auth');

const router = express.Router();
router.use(protect, requireTenant, requireActiveSubscription);

router.route('/').get(getPayments).post(createPayment);
router.get('/fee-collection', getFeeCollectionSettings);
router.put('/fee-collection', requireRole('owner', 'admin'), updateFeeCollectionSettings);
router.get('/family-dues', getFamilyDues);
router.post('/bulk-mark-paid', requireRole('owner', 'admin', 'staff'), bulkMarkPaid);
router.post('/bulk-remind', requireRole('owner', 'admin', 'staff'), bulkRemind);
router.post('/:id/pay-link', requireRole('owner', 'admin', 'staff'), sendPayLink);
router.patch('/:id/mark-paid', markPaid);
router.get('/:id/receipt', getReceipt);
router.route('/:id').put(updatePayment).delete(requireRole('owner', 'admin'), deletePayment);

module.exports = router;
