const express = require('express');
const router = express.Router();
const reportController = require('../controllers/reportController');
const { verifyAdmin } = require('./adminRoutes');

router.get('/daily-collection', verifyAdmin, reportController.getDailyCollection);
router.get('/winning', verifyAdmin, reportController.getWinningReport);
router.get('/pnl', verifyAdmin, reportController.getPnLReport);
router.get('/customer-ledger', verifyAdmin, reportController.getCustomerLedger);
router.get('/settlement', verifyAdmin, reportController.getSettlementReport);

module.exports = router;
