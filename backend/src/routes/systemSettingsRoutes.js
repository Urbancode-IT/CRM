const express = require('express');
const { protect, requireTenant, requireRole } = require('../middleware/auth');
const {
  getOverview,
  getIntegrations,
  updateMessagingApis,
  listEmailTemplates,
  getEmailTemplateByCode,
  updateEmailTemplate,
  updateSystemSettings,
  listTenantAudit,
  listChannelTemplates,
  updateChannelTemplate,
  runBackupNow,
  previewAiDigest,
  transferOwnership,
  requestWorkspaceDelete,
} = require('../controllers/systemSettingsController');

const router = express.Router();

router.use(protect, requireTenant);
router.use(requireRole('owner', 'admin'));

router.get('/overview', getOverview);
router.get('/integrations', getIntegrations);
router.put('/messaging-apis', updateMessagingApis);
router.get('/email-templates', listEmailTemplates);
router.get('/email-templates/:code', getEmailTemplateByCode);
router.put('/email-templates/:code', updateEmailTemplate);
router.get('/channel-templates', listChannelTemplates);
router.put('/channel-templates/:code', updateChannelTemplate);
router.post('/backup/run', runBackupNow);
router.post('/ai-digest/preview', previewAiDigest);
router.post('/transfer-ownership', transferOwnership);
router.post('/delete-workspace', requestWorkspaceDelete);
router.put('/', updateSystemSettings);
router.get('/audit', listTenantAudit);

module.exports = router;
