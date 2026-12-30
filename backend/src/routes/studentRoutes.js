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
const { attachInstructorScope } = require('../middleware/instructorScope');

const router = express.Router();
router.use(...crmGuards('students'), attachInstructorScope);

router.route('/').get(getStudents).post(createStudent);
router.post('/import', requireRole('owner', 'admin', 'staff'), importStudents);
router.get('/:id/family', getStudentFamily);
router.get('/:id/certificate', downloadCertificate);
router.get('/:id/id-card', downloadIdCard);
router
  .route('/:id')
  .get(getStudent)
  .put(updateStudent)
  .delete(requireRole('owner', 'admin'), deleteStudent);

module.exports = router;
