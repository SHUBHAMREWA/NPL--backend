const express = require('express');
const router = express.Router();
const bettingController = require('../controllers/bettingController');
const { verifyAdmin } = require('./adminRoutes');

router.post('/', verifyAdmin, bettingController.placeBets);
router.get('/', verifyAdmin, bettingController.getAllBettingHistory);
router.get('/user/:userId', verifyAdmin, bettingController.getUserBettingHistory);
router.delete('/:id', verifyAdmin, bettingController.cancelBet);
router.put('/:id', verifyAdmin, bettingController.editBet);

module.exports = router;
