const express = require('express');
const ctrl = require('../controllers/courseController');
const { protect, requireTenant, requireActiveSubscription, requireRole } = require('../middleware/auth');
const { requireModule } = require('../middleware/entitlements');
const { attachTenantDatabase } = require('../middleware/tenantDatabase');

const router = express.Router();
router.use(
  protect,
  requireTenant,
  requireActiveSubscription,
  requireModule('courses'),
  attachTenantDatabase
);

router.get('/', ctrl.listCourses);
router.post('/', requireRole('owner', 'admin'), ctrl.createCourse);
router.patch('/:id', requireRole('owner', 'admin'), ctrl.updateCourse);
router.delete('/:id', requireRole('owner', 'admin'), ctrl.deleteCourse);

module.exports = router;
