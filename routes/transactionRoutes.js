const express = require('express');
const router = express.Router();
const transactionController = require('../controllers/transactionController');
const { verifyAdmin } = require('./adminRoutes');

// GET user transaction log (admin only)
router.get('/user/:userId', verifyAdmin, transactionController.getUserTransactions);

module.exports = router;
