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

const router = express.Router();
router.use(...crmGuards('custom_modules'));

router.get('/', listModules);
router.post('/', createModule);
router.patch('/:id', updateModule);
router.delete('/:id', deleteModule);
router.post('/:id/sections', addSection);
router.patch('/:id/sections/:sectionId', updateSection);
router.delete('/:id/sections/:sectionId', deleteSection);

module.exports = router;
