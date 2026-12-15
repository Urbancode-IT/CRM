const express = require('express');
const { publicTrialMeta, publicCreateTrial } = require('../controllers/centreDeskController');

const router = express.Router();
router.get('/:slug', publicTrialMeta);
router.post('/:slug', publicCreateTrial);

module.exports = router;
