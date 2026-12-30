const express = require('express');
const ctrl = require('../controllers/platformController');
const integrations = require('../controllers/platformIntegrationController');
const { protect, requireSuperAdmin, requireTenant } = require('../middleware/auth');

const router = express.Router();

router.get('/entitlements', protect, requireTenant, ctrl.getEntitlementsForMe);

router.use(protect, requireSuperAdmin);

router.get('/overview', ctrl.overview);
router.get('/clients', ctrl.listClients);
router.post('/clients', ctrl.createClient);
router.get('/clients/:id', ctrl.getClient);
router.patch('/clients/:id', ctrl.updateClient);
router.patch('/clients/:id/status', ctrl.setClientStatus);
router.post('/clients/:id/plan', ctrl.assignPlan);
router.patch('/clients/:id/subscription', ctrl.updateSubscription);
router.put('/clients/:id/modules', ctrl.setClientModules);
router.post('/clients/:id/database/test', ctrl.testDatabase);
router.put('/clients/:id/database', ctrl.saveDatabase);
router.post('/clients/:id/database/initialize', ctrl.initializeDatabase);
router.post('/clients/:id/database/migrate', ctrl.migrateDatabase);
router.post('/clients/:id/database/disconnect', ctrl.disconnectDatabase);
router.post('/clients/:id/database/activate', ctrl.activateDatabase);
router.post('/clients/:id/database/rotate', ctrl.rotateDatabaseSecret);
router.get('/clients/:id/integrations', integrations.getClientIntegrations);
router.put('/clients/:id/integrations/messaging', integrations.saveClientMessaging);
router.put('/clients/:id/integrations/smtp', integrations.saveClientSmtp);
router.post('/clients/:id/integrations/smtp/test', integrations.testClientSmtp);
router.post('/clients/:id/integrations/smtp/disconnect', integrations.disconnectClientSmtp);
router.put('/clients/:id/integrations/gemini', integrations.saveClientGemini);
router.post('/clients/:id/integrations/gemini/test', integrations.testClientGemini);
router.post('/clients/:id/integrations/gemini/disconnect', integrations.disconnectClientGemini);
router.put('/clients/:id/integrations/payment', integrations.saveClientFeeAccount);
router.put('/clients/:id/integrations/gateway', integrations.saveClientGateway);
router.post('/clients/:id/integrations/gateway/test', integrations.testClientGateway);
router.post('/clients/:id/integrations/gateway/disconnect', integrations.disconnectClientGateway);
router.put('/clients/:id/integrations/webhook', integrations.saveClientWebhook);
router.put('/clients/:id/integrations/workspace', integrations.saveClientWorkspace);

router.get('/plans', ctrl.listPlans);
router.post('/plans', ctrl.createPlan);
router.patch('/plans/:id', ctrl.updatePlan);
router.put('/plans/:id/modules', ctrl.setPlanModules);

router.get('/modules', ctrl.listModules);
router.patch('/modules/:id', ctrl.updateModule);

router.get('/subscriptions', ctrl.listSubscriptions);
router.get('/invoices', ctrl.listInvoices);
router.get('/usage', ctrl.listUsage);
router.get('/integrations', ctrl.listIntegrations);
router.get('/databases', ctrl.listDatabases);
router.post('/databases/health', ctrl.probeDatabases);
router.get('/tickets', ctrl.listTickets);
router.post('/tickets', ctrl.createTicket);
router.patch('/tickets/:id', ctrl.updateTicket);
router.get('/audit-logs', ctrl.listAudit);
router.get('/settings', ctrl.listSettings);
router.put('/settings', ctrl.saveSetting);

module.exports = router;
