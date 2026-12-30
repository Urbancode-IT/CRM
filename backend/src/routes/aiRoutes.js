const express = require('express');
const ctrl = require('../controllers/aiController');
const { crmGuards } = require('../middleware/crmGuards');
const { aiLimiter } = require('../middleware/rateLimit');

const router = express.Router();
router.use(aiLimiter, ...crmGuards('ai_assistant'));

router.post('/students/:id/analysis', ctrl.studentAnalysis);
router.get('/attendance-risk', ctrl.getAttendanceRisk);
router.get('/fee-insights', ctrl.getFeeInsights);
router.post('/assistant', ctrl.assistant);
router.post('/reports', ctrl.report);
router.post('/email-drafts', ctrl.createEmailDraft);
router.post('/email-drafts/send', ctrl.sendEmailDraft);
router.get('/documents', ctrl.listDocuments);
router.post('/documents', ctrl.uploadDocument);
router.post('/documents/:id/ask', ctrl.askDocument);

module.exports = router;
