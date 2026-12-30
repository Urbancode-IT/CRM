const express = require('express');
const ctrl = require('../controllers/parentCrmController');
const { protect, requireTenant, requireActiveSubscription, requireRole } = require('../middleware/auth');
const { requireModule } = require('../middleware/entitlements');
const { attachTenantDatabase } = require('../middleware/tenantDatabase');

const router = express.Router();
router.use(
  protect,
  requireTenant,
  requireActiveSubscription,
  requireModule('parents'),
  attachTenantDatabase
);

router.get('/', ctrl.listParents);
router.post('/', requireRole('owner', 'admin', 'staff'), ctrl.createParent);
router.get('/:id', ctrl.getParent);
router.patch('/:id', requireRole('owner', 'admin', 'staff'), ctrl.updateParent);

module.exports = router;
