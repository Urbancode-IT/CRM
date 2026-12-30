const express = require('express');
const {
  feesReport,
  attendanceReport,
  studentsExport,
  overviewReport,
} = require('../controllers/reportController');
const { crmGuards } = require('../middleware/crmGuards');
const { requirePermission, requireFeature } = require('../middleware/permissions');

const router = express.Router();
router.use(...crmGuards('reports'), requirePermission('reports.export'), requireFeature('export'));

router.get('/overview', requirePermission('fees.view'), overviewReport);
router.get('/fees', requirePermission('fees.view'), feesReport);
router.get('/attendance', attendanceReport);
router.get('/students', studentsExport);

module.exports = router;
