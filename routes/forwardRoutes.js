const express = require('express');
const router = express.Router();
const forwardController = require('../controllers/forwardController');
const { verifyAdmin } = require('./adminRoutes');

router.get('/', verifyAdmin, forwardController.getAllForwards);
router.post('/', verifyAdmin, forwardController.createForward);
router.put('/:id', verifyAdmin, forwardController.updateForward);
router.delete('/:id', verifyAdmin, forwardController.deleteForward);

module.exports = router;
