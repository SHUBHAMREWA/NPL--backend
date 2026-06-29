const express = require('express');
const router = express.Router();
const settingsController = require('../controllers/settingsController');
const { verifyAdmin } = require('./adminRoutes');

// GET current payout rates (public — needed for bet entry)
router.get('/', settingsController.getSettings);

// PUT update payout rates (admin only)
router.put('/', verifyAdmin, settingsController.updateSettings);

module.exports = router;
