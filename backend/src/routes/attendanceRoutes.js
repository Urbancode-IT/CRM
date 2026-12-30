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
const { attachInstructorScope } = require('../middleware/instructorScope');

const router = express.Router();
router.use(...crmGuards('attendance'), attachInstructorScope);

router.get('/report/monthly', getMonthlyReport);
router.get('/check-in-qr', getCheckInQr);
router.get('/students/:studentId/check-in-qr', getStudentCheckInQr);
router.post('/quick-present', quickPresent);
router.get('/', getAttendance);
router.post('/mark', markAttendance);
router.post('/mark-bulk', markBulkAttendance);
router.delete('/:id', deleteAttendance);

module.exports = router;
