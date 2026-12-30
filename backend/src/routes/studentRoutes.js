const express = require('express');
const {
  getStudents,
  getStudent,
  createStudent,
  updateStudent,
  deleteStudent,
  importStudents,
  getStudentFamily,
  downloadCertificate,
  downloadIdCard,
} = require('../controllers/studentController');
const { requireRole } = require('../middleware/auth');
const { crmGuards } = require('../middleware/crmGuards');
const { requirePermission } = require('../middleware/permissions');
const { attachInstructorScope } = require('../middleware/instructorScope');

const router = express.Router();
router.use(...crmGuards('students'), attachInstructorScope);

router.route('/').get(getStudents).post(requirePermission('students.manage'), createStudent);
router.post('/import', requirePermission('students.manage'), importStudents);
router.get('/:id/family', getStudentFamily);
router.get('/:id/certificate', downloadCertificate);
router.get('/:id/id-card', downloadIdCard);
router
  .route('/:id')
  .get(getStudent)
  .put(requirePermission('students.manage'), updateStudent)
  .delete(requireRole('owner', 'admin'), requirePermission('students.manage'), deleteStudent);

module.exports = router;
