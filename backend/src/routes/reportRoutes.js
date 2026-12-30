const express = require('express');
const {
  feesReport,
  attendanceReport,
  studentsExport,
  overviewReport,
} = require('../controllers/reportController');
const { crmGuards } = require('../middleware/crmGuards');

const router = express.Router();
router.use(...crmGuards('reports'));

router.get('/overview', overviewReport);
router.get('/fees', feesReport);
router.get('/attendance', attendanceReport);
router.get('/students', studentsExport);

module.exports = router;
