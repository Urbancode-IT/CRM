const express = require('express');
const ctrl = require('../controllers/messagingController');
const { requireRole } = require('../middleware/auth');
const { crmGuards } = require('../middleware/crmGuards');

const router = express.Router();
router.use(...crmGuards('messages'));

router.get('/templates', ctrl.listTemplates);
router.get('/history', ctrl.listMessageHistory);
router.post('/send', requireRole('owner', 'admin', 'staff'), ctrl.sendQuickMessage);

module.exports = router;
