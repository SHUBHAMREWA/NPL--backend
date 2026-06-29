const express = require('express');
const router = express.Router();
const resultController = require('../controllers/resultController');
const { verifyAdmin } = require('./adminRoutes');

router.post('/', verifyAdmin, resultController.publishResult);
router.get('/single', resultController.getSingleResult);
router.get('/pending', verifyAdmin, resultController.getPendingResults);
router.get('/', resultController.getAllResults);

module.exports = router;
