const express = require('express');
const {
  getTasks,
  createTask,
  createBatchTasks,
  updateTask,
  deleteTask,
} = require('../controllers/taskController');
const { crmGuards } = require('../middleware/crmGuards');

const router = express.Router();
router.use(...crmGuards('tasks'));

router.route('/').get(getTasks).post(createTask);
router.post('/batch', createBatchTasks);
router.route('/:id').put(updateTask).delete(deleteTask);

module.exports = router;
