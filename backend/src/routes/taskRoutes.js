const express = require('express');
const {
  getTasks,
  createTask,
  createBatchTasks,
  updateTask,
  deleteTask,
} = require('../controllers/taskController');
const { crmGuards } = require('../middleware/crmGuards');
const { requireRole } = require('../middleware/auth');

const router = express.Router();
router.use(...crmGuards('tasks'));

router.route('/').get(getTasks).post(createTask);
router.post('/batch', requireRole('owner', 'admin', 'staff'), createBatchTasks);
router.route('/:id').put(updateTask).delete(requireRole('owner', 'admin', 'staff'), deleteTask);

module.exports = router;
