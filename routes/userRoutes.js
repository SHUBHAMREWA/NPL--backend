const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { verifyAdmin } = require('./adminRoutes');

router.get('/', verifyAdmin, userController.getAllUsers);
router.post('/', verifyAdmin, userController.createUser);
router.get('/:id', verifyAdmin, userController.getUserById);
router.put('/:id', verifyAdmin, userController.updateUser);
router.delete('/:id', verifyAdmin, userController.deleteUser);
router.post('/:id/add-points', verifyAdmin, userController.addPoints);

module.exports = router;
