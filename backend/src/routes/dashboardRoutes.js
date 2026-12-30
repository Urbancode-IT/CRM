const express = require('express');
const { getDashboard } = require('../controllers/dashboardController');
const { crmGuards } = require('../middleware/crmGuards');

const router = express.Router();
router.use(...crmGuards('dashboard'));
router.get('/', getDashboard);

module.exports = router;
