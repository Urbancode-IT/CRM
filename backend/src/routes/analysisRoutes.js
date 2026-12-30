const express = require('express');
const { getStudentAnalysis } = require('../controllers/analysisController');
const { crmGuards } = require('../middleware/crmGuards');
const { requireFeature } = require('../middleware/permissions');

const router = express.Router();
router.get('/:id', ...crmGuards('ai_analysis'), requireFeature('ai_analysis'), getStudentAnalysis);

module.exports = router;
