const express = require('express');
const router = express.Router();
const marketController = require('../controllers/marketController');
const { verifyAdmin } = require('./adminRoutes');

router.get('/', marketController.getAllMarkets);
router.post('/', verifyAdmin, marketController.createMarket);
router.put('/:id/status', verifyAdmin, marketController.updateMarketStatus);
router.put('/:id', verifyAdmin, marketController.updateMarket);
router.delete('/:id', verifyAdmin, marketController.deleteMarket);

module.exports = router;
