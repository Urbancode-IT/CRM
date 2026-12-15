const express = require('express');
const {
  listAnnouncements,
  createAnnouncement,
  updateAnnouncement,
  deleteAnnouncement,
  listTrials,
  updateTrial,
  convertTrialToStudent,
  listOnlineClasses,
  saveOnlineClass,
  deleteOnlineClass,
  listReferrals,
  createReferral,
  updateReferral,
  listBranches,
  listPayroll,
  generatePayroll,
  updatePayroll,
  payrollSlip,
  syncWhatsAppTemplates,
  listWhatsAppSync,
  mapWhatsAppTemplate,
  getNotifications,
  createNotification,
  markNotificationsRead,
  listStaffLeaves,
  createStaffLeave,
  updateStaffLeave,
  listTimetable,
  saveTimetableSlot,
  deleteTimetableSlot,
  listExpenses,
  createExpense,
  deleteExpense,
  listHomework,
  createHomework,
  deleteHomework,
} = require('../controllers/centreDeskController');
const { protect, requireTenant, requireRole, requireActiveSubscription } = require('../middleware/auth');

const router = express.Router();
router.use(protect, requireTenant, requireActiveSubscription);

router.get('/branches', listBranches);
router.get('/notifications', getNotifications);
router.post('/notifications', requireRole('owner', 'admin', 'staff'), createNotification);
router.post('/notifications/read', requireRole('owner', 'admin', 'staff'), markNotificationsRead);

router.get('/announcements', listAnnouncements);
router.post('/announcements', requireRole('owner', 'admin', 'staff'), createAnnouncement);
router.put('/announcements/:id', requireRole('owner', 'admin', 'staff'), updateAnnouncement);
router.delete('/announcements/:id', requireRole('owner', 'admin'), deleteAnnouncement);

router.get('/trials', listTrials);
router.patch('/trials/:id', requireRole('owner', 'admin', 'staff'), updateTrial);
router.post('/trials/:id/convert', requireRole('owner', 'admin', 'staff'), convertTrialToStudent);

router.get('/online-classes', listOnlineClasses);
router.post('/online-classes', requireRole('owner', 'admin', 'staff'), saveOnlineClass);
router.delete('/online-classes/:id', requireRole('owner', 'admin', 'staff'), deleteOnlineClass);

router.get('/referrals', listReferrals);
router.post('/referrals', requireRole('owner', 'admin', 'staff'), createReferral);
router.patch('/referrals/:id', requireRole('owner', 'admin', 'staff'), updateReferral);

router.get('/payroll', listPayroll);
router.post('/payroll/generate', requireRole('owner', 'admin'), generatePayroll);
router.patch('/payroll/:id', requireRole('owner', 'admin'), updatePayroll);
router.get('/payroll/:id/slip', payrollSlip);

router.get('/whatsapp-sync', listWhatsAppSync);
router.post('/whatsapp-sync', requireRole('owner', 'admin'), syncWhatsAppTemplates);
router.put('/whatsapp-map/:code', requireRole('owner', 'admin'), mapWhatsAppTemplate);

router.get('/leaves', listStaffLeaves);
router.post('/leaves', requireRole('owner', 'admin', 'staff'), createStaffLeave);
router.patch('/leaves/:id', requireRole('owner', 'admin'), updateStaffLeave);

router.get('/timetable', listTimetable);
router.post('/timetable', requireRole('owner', 'admin', 'staff'), saveTimetableSlot);
router.delete('/timetable/:id', requireRole('owner', 'admin', 'staff'), deleteTimetableSlot);

router.get('/expenses', listExpenses);
router.post('/expenses', requireRole('owner', 'admin', 'staff'), createExpense);
router.delete('/expenses/:id', requireRole('owner', 'admin'), deleteExpense);

router.get('/homework', listHomework);
router.post('/homework', requireRole('owner', 'admin', 'staff', 'instructor'), createHomework);
router.delete('/homework/:id', requireRole('owner', 'admin', 'staff'), deleteHomework);

module.exports = router;
