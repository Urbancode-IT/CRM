const express = require('express');
const {
  listTrash,
  restoreItem,
  permanentDelete,
  emptyTrash,
} = require('../controllers/recycleBinController');
const { requireRole } = require('../middleware/auth');
const { crmGuards } = require('../middleware/crmGuards');
const { requirePermission } = require('../middleware/permissions');

const router = express.Router();
router.use(...crmGuards('recycle_bin'));

router.get('/', requirePermission('students.manage'), listTrash);
router.post('/empty', requireRole('owner', 'admin'), emptyTrash);
router.post('/:id/restore', requirePermission('students.manage'), restoreItem);
router.delete('/:id', requireRole('owner', 'admin'), permanentDelete);

module.exports = router;
