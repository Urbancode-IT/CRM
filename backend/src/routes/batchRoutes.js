const express = require('express');
const {
  listBatches,
  createBatch,
  updateBatch,
  deleteBatch,
  getTimetable,
} = require('../controllers/batchController');
const { requireRole } = require('../middleware/auth');
const { crmGuards } = require('../middleware/crmGuards');

const router = express.Router();
router.use(...crmGuards('batches'));

router.get('/timetable', getTimetable);
router.get('/', listBatches);
router.post('/', requireRole('owner', 'admin'), createBatch);
router.patch('/:id', requireRole('owner', 'admin'), updateBatch);
router.delete('/:id', requireRole('owner', 'admin'), deleteBatch);

module.exports = router;
