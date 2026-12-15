const express = require('express');
const {
  unlock,
  overview,
  updateTenantStatus,
  updateTenantRent,
  recordTenantRentPayment,
} = require('../controllers/ownerVaultController');
const { requireOwnerVault } = require('../middleware/ownerVault');
const { authLimiter } = require('../middleware/rateLimit');

const router = express.Router();

router.post('/unlock', authLimiter, unlock);

router.use(requireOwnerVault);
router.get('/overview', overview);
router.patch('/tenants/:id', updateTenantStatus);
router.put('/tenants/:id/rent', updateTenantRent);
router.post('/tenants/:id/rent/payments', recordTenantRentPayment);

module.exports = router;
