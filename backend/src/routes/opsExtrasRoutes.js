const express = require('express');
const ctrl = require('../controllers/opsExtrasController');
const { requireRole } = require('../middleware/auth');
const { crmGuards } = require('../middleware/crmGuards');

const router = express.Router();
router.use(...crmGuards('dashboard'));

router.get('/consent-forms', ctrl.listConsentForms);
router.post('/consent-forms', requireRole('owner', 'admin', 'staff'), ctrl.createConsentForm);
router.delete('/consent-forms/:id', requireRole('owner', 'admin'), ctrl.deleteConsentForm);
router.get('/consent-signatures', requireRole('owner', 'admin', 'staff'), ctrl.listConsentSignatures);

router.get('/progress-notes', ctrl.listProgressNotes);
router.post('/progress-notes', requireRole('owner', 'admin', 'staff', 'instructor'), ctrl.createProgressNote);
router.delete('/progress-notes/:id', requireRole('owner', 'admin', 'staff'), ctrl.deleteProgressNote);

router.get('/transport', ctrl.listTransport);
router.post('/transport', requireRole('owner', 'admin', 'staff'), ctrl.saveTransportRoute);
router.delete('/transport/:id', requireRole('owner', 'admin'), ctrl.deleteTransportRoute);

router.get('/inventory', ctrl.listInventory);
router.post('/inventory', requireRole('owner', 'admin', 'staff'), ctrl.saveInventoryItem);
router.delete('/inventory/:id', requireRole('owner', 'admin'), ctrl.deleteInventoryItem);

router.get('/lost-found', ctrl.listLostFound);
router.post('/lost-found', requireRole('owner', 'admin', 'staff'), ctrl.createLostFound);
router.patch('/lost-found/:id', requireRole('owner', 'admin', 'staff'), ctrl.updateLostFound);

module.exports = router;
