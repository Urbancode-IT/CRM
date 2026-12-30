const express = require('express');
const ctrl = require('../controllers/messagingController');
const { crmGuards } = require('../middleware/crmGuards');
const { requirePermission } = require('../middleware/permissions');

const router = express.Router();
router.use(...crmGuards('messages'));

router.get('/templates', ctrl.listTemplates);
router.get('/history', requirePermission('messages.send'), ctrl.listMessageHistory);
router.post('/send', requirePermission('messages.send'), ctrl.sendQuickMessage);

module.exports = router;
