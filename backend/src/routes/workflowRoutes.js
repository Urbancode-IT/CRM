const express = require('express');
const {
  listWorkflows,
  createWorkflow,
  updateWorkflow,
  deleteWorkflow,
} = require('../controllers/workflowController');
const { crmGuards } = require('../middleware/crmGuards');
const { requirePermission } = require('../middleware/permissions');

const router = express.Router();
router.use(...crmGuards('workflows'));

router.get('/', listWorkflows);
router.post('/', requirePermission('workflows.manage'), createWorkflow);
router.patch('/:id', requirePermission('workflows.manage'), updateWorkflow);
router.delete('/:id', requirePermission('workflows.manage'), deleteWorkflow);

module.exports = router;
