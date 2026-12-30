const express = require('express');
const {
  listTrash,
  restoreItem,
  permanentDelete,
  emptyTrash,
} = require('../controllers/recycleBinController');
const { requireRole } = require('../middleware/auth');
const { crmGuards } = require('../middleware/crmGuards');

const router = express.Router();
router.use(...crmGuards('recycle_bin'));

router.get('/', listTrash);
router.post('/empty', requireRole('owner', 'admin'), emptyTrash);
router.post('/:id/restore', restoreItem);
router.delete('/:id', requireRole('owner', 'admin'), permanentDelete);

module.exports = router;
