const express = require('express');
const { previewCheckIn, submitCheckIn } = require('../controllers/publicAttendanceController');

const router = express.Router();

router.get('/check-in', previewCheckIn);
router.post('/check-in', submitCheckIn);

module.exports = router;