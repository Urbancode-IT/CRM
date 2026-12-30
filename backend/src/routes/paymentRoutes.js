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
const { requirePermission } = require('../middleware/permissions');

const router = express.Router();
router.use(...crmGuards('payments'));

router.route('/').get(requirePermission('fees.view'), getPayments).post(requirePermission('fees.manage'), createPayment);
router.get('/fee-collection', requirePermission('fees.view'), getFeeCollectionSettings);
router.put('/fee-collection', requireRole('owner', 'admin'), updateFeeCollectionSettings);
router.get('/family-dues', requirePermission('fees.view'), getFamilyDues);
router.post('/bulk-mark-paid', requirePermission('fees.manage'), bulkMarkPaid);
router.post('/bulk-remind', requirePermission('fees.manage'), bulkRemind);
router.post('/:id/pay-link', requirePermission('fees.manage'), sendPayLink);
router.patch('/:id/mark-paid', requirePermission('fees.manage'), markPaid);
router.patch('/:id/partial', requirePermission('fees.manage'), recordPartialPayment);
router.get('/:id/receipt', requirePermission('fees.view'), getReceipt);
router
  .route('/:id')
  .put(requirePermission('fees.manage'), updatePayment)
  .delete(requireRole('owner', 'admin'), requirePermission('fees.manage'), deletePayment);

module.exports = router;
