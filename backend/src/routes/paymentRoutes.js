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
  recordPartialPayment,
} = require('../controllers/paymentController');
const { requireRole } = require('../middleware/auth');
const { crmGuards } = require('../middleware/crmGuards');

const router = express.Router();
router.use(...crmGuards('payments'));

router.route('/').get(getPayments).post(createPayment);
router.get('/fee-collection', getFeeCollectionSettings);
router.put('/fee-collection', requireRole('owner', 'admin'), updateFeeCollectionSettings);
router.get('/family-dues', getFamilyDues);
router.post('/bulk-mark-paid', requireRole('owner', 'admin', 'staff'), bulkMarkPaid);
router.post('/bulk-remind', requireRole('owner', 'admin', 'staff'), bulkRemind);
router.post('/:id/pay-link', requireRole('owner', 'admin', 'staff'), sendPayLink);
router.patch('/:id/mark-paid', markPaid);
router.patch('/:id/partial', recordPartialPayment);
router.get('/:id/receipt', getReceipt);
router.route('/:id').put(updatePayment).delete(requireRole('owner', 'admin'), deletePayment);

module.exports = router;
