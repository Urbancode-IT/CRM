const express = require('express');
const ctrl = require('../controllers/aiController');
const { crmGuards } = require('../middleware/crmGuards');
const { requirePermission, requireFeature } = require('../middleware/permissions');
const { aiLimiter } = require('../middleware/rateLimit');

const router = express.Router();
router.use(aiLimiter, ...crmGuards('ai_assistant'), requireFeature('ai_analysis'));

router.post('/students/:id/analysis', ctrl.studentAnalysis);
router.get('/attendance-risk', ctrl.getAttendanceRisk);
router.get('/fee-insights', requirePermission('fees.view'), ctrl.getFeeInsights);
router.post('/assistant', requirePermission('fees.view'), ctrl.assistant);
router.post('/reports', requirePermission('fees.view'), ctrl.report);
router.post('/email-drafts', requirePermission('messages.send'), ctrl.createEmailDraft);
router.post('/email-drafts/send', requirePermission('messages.send'), ctrl.sendEmailDraft);
router.get('/documents', ctrl.listDocuments);
router.post('/documents', ctrl.uploadDocument);
router.post('/documents/:id/ask', ctrl.askDocument);

module.exports = router;
