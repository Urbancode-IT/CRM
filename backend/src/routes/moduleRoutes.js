const express = require('express');
const {
  listModules,
  createModule,
  updateModule,
  deleteModule,
  addSection,
  updateSection,
  deleteSection,
} = require('../controllers/moduleController');
const { crmGuards } = require('../middleware/crmGuards');
const { requirePermission } = require('../middleware/permissions');

const router = express.Router();
router.use(...crmGuards('custom_modules'));

router.get('/', listModules);
router.post('/', requirePermission('modules.manage'), createModule);
router.patch('/:id', requirePermission('modules.manage'), updateModule);
router.delete('/:id', requirePermission('modules.manage'), deleteModule);
router.post('/:id/sections', requirePermission('modules.manage'), addSection);
router.patch('/:id/sections/:sectionId', requirePermission('modules.manage'), updateSection);
router.delete('/:id/sections/:sectionId', requirePermission('modules.manage'), deleteSection);

module.exports = router;
