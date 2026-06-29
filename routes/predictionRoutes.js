const express = require('express');
const router = express.Router();
const predictionController = require('../controllers/predictionController');
const { verifyAdmin } = require('./adminRoutes');

router.post('/', verifyAdmin, predictionController.createPrediction);
router.get('/', verifyAdmin, predictionController.getAllPredictions);
router.get('/leaderboard', predictionController.getLeaderboard);

module.exports = router;
