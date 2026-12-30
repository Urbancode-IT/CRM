const express = require('express');
const {
  listWorkflows,
  createWorkflow,
  updateWorkflow,
  deleteWorkflow,
} = require('../controllers/workflowController');
const { requireRole } = require('../middleware/auth');
const { crmGuards } = require('../middleware/crmGuards');

const router = express.Router();
router.use(...crmGuards('workflows'));

router.get('/', listWorkflows);
router.post('/', requireRole('owner', 'admin'), createWorkflow);
router.patch('/:id', requireRole('owner', 'admin'), updateWorkflow);
router.delete('/:id', requireRole('owner', 'admin'), deleteWorkflow);

module.exports = router;
