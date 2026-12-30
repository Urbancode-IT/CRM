const express = require('express');
const ctrl = require('../controllers/customModuleController');
const { requireRole } = require('../middleware/auth');
const { crmGuards } = require('../middleware/crmGuards');
const { requirePermission, requireFeature } = require('../middleware/permissions');

const router = express.Router();
router.use(...crmGuards('custom_modules'));

router.get('/', ctrl.listModules);
router.get('/catalog', ctrl.listCatalog);
router.post('/catalog/:catalogId/install', requirePermission('modules.manage'), ctrl.installCatalogModule);
router.post('/', requirePermission('modules.manage'), ctrl.createModule);
router.patch('/:id', requirePermission('modules.manage'), ctrl.updateModule);
router.delete('/:id', requirePermission('modules.manage'), ctrl.deleteModule);

router.get('/:id/fields', ctrl.listFields);
router.post('/:id/fields', requirePermission('modules.manage'), ctrl.createField);
router.patch('/:id/fields/:fieldId', requirePermission('modules.manage'), ctrl.updateField);
router.delete('/:id/fields/:fieldId', requirePermission('modules.manage'), ctrl.deleteField);
router.put('/:id/fields/reorder', requirePermission('modules.manage'), ctrl.reorderFields);

router.get('/:id/records', ctrl.listRecords);
router.get('/:id/records/export', requirePermission('reports.export'), requireFeature('export'), ctrl.exportRecords);
router.post('/:id/records', ctrl.createRecord);
router.post(
  '/:id/records/:recordId/convert-student',
  requirePermission('students.manage'),
  ctrl.convertRecordToStudent
);
router.get('/:id/records/:recordId', ctrl.getRecord);
router.patch('/:id/records/:recordId', ctrl.updateRecord);
router.delete('/:id/records/:recordId', requireRole('owner', 'admin', 'staff'), ctrl.deleteRecord);

module.exports = router;
