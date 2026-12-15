const express = require('express');
const { publicConsentMeta, publicConsentSign } = require('../controllers/opsExtrasController');

const router = express.Router();
router.get('/:slug/:formId', publicConsentMeta);
router.post('/:slug/:formId', publicConsentSign);

module.exports = router;
