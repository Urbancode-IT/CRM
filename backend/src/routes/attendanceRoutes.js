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
const { protect, requireTenant, requireActiveSubscription } = require('../middleware/auth');
const { attachInstructorScope } = require('../middleware/instructorScope');

const router = express.Router();
router.use(protect, requireTenant, requireActiveSubscription, attachInstructorScope);

router.get('/report/monthly', getMonthlyReport);
router.get('/check-in-qr', getCheckInQr);
router.get('/students/:studentId/check-in-qr', getStudentCheckInQr);
router.post('/quick-present', quickPresent);
router.get('/', getAttendance);
router.post('/mark', markAttendance);
router.post('/mark-bulk', markBulkAttendance);
router.delete('/:id', deleteAttendance);

module.exports = router;
