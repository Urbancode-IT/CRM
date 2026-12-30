const express = require('express');
const { getStudentAnalysis } = require('../controllers/analysisController');
const { crmGuards } = require('../middleware/crmGuards');

const router = express.Router();
router.get('/:id', ...crmGuards('ai_analysis'), getStudentAnalysis);

module.exports = router;
