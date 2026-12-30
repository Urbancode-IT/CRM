const express = require('express');
const {
  getAttendance,
  markAttendance,
  markBulkAttendance,
  deleteAttendance,
  getMonthlyReport,
  getCheckInQr,
  quickPresent,
  getStudentCheckInQr,
} = require('../controllers/attendanceController');
const { crmGuards } = require('../middleware/crmGuards');
const { requirePermission } = require('../middleware/permissions');
const { attachInstructorScope } = require('../middleware/instructorScope');

const router = express.Router();
router.use(...crmGuards('attendance'), attachInstructorScope);

router.get('/report/monthly', getMonthlyReport);
router.get('/check-in-qr', getCheckInQr);
router.get('/students/:studentId/check-in-qr', getStudentCheckInQr);
router.post('/quick-present', requirePermission('attendance.mark'), quickPresent);
router.get('/', getAttendance);
router.post('/mark', requirePermission('attendance.mark'), markAttendance);
router.post('/mark-bulk', requirePermission('attendance.mark'), markBulkAttendance);
router.delete('/:id', requirePermission('attendance.mark'), deleteAttendance);

module.exports = router;
