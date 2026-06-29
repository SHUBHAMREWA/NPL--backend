const User = require('../models/User');
const Transaction = require('../models/Transaction');

// Create a new user
exports.createUser = async (req, res) => {
  try {
    const { userName, mobileNumber, email, initialPoints } = req.body;
    
    if (!userName || !mobileNumber) {
      return res.status(400).json({ message: 'User name and mobile number are required' });
    }

    const existingUser = await User.findOne({ mobileNumber });
    if (existingUser) {
      return res.status(400).json({ message: 'A user with this mobile number already exists' });
    }

    const newUser = new User({
      userName,
      mobileNumber,
      email: email || '',
      totalPoints: initialPoints !== undefined ? Number(initialPoints) : 0
    });

    await newUser.save();

    if (newUser.totalPoints > 0) {
      const transaction = new Transaction({
        user: newUser._id,
        type: 'POINTS_ADDED',
        amount: newUser.totalPoints,
        balanceBefore: 0,
        balanceAfter: newUser.totalPoints,
        description: 'Account created with initial points'
      });
      await transaction.save();
    }

    res.status(201).json(newUser);
  } catch (error) {
    res.status(500).json({ message: 'Error creating user', error: error.message });
  }
};

// Get all users
exports.getAllUsers = async (req, res) => {
  try {
    const users = await User.find().sort({ createdAt: -1 }).lean();
    res.status(200).json(users);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching users', error: error.message });
  }
};

// Get a single user by ID
exports.getUserById = async (req, res) => {
  try {
    const user = await User.findById(req.params.id).lean();
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.status(200).json(user);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching user', error: error.message });
  }
};

// Update a user
exports.updateUser = async (req, res) => {
  try {
    const { userName, email, isActive, totalPoints } = req.body;
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const prevPoints = user.totalPoints;
    if (userName !== undefined) user.userName = userName;
    if (email !== undefined) user.email = email;
    if (isActive !== undefined) user.isActive = isActive;
    
    let pointsChanged = false;
    if (totalPoints !== undefined && Number(totalPoints) !== prevPoints) {
      user.totalPoints = Number(totalPoints);
      pointsChanged = true;
    }

    await user.save();

    if (pointsChanged) {
      const transaction = new Transaction({
        user: user._id,
        type: 'POINTS_EDITED',
        amount: user.totalPoints - prevPoints,
        balanceBefore: prevPoints,
        balanceAfter: user.totalPoints,
        description: `Points edited by admin. Changed from ${prevPoints} to ${user.totalPoints}`
      });
      await transaction.save();
    }

    res.status(200).json(user);
  } catch (error) {
    res.status(500).json({ message: 'Error updating user', error: error.message });
  }
};

// Delete a user
exports.deleteUser = async (req, res) => {
  try {
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.status(200).json({ message: 'User deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting user', error: error.message });
  }
};

// Add points to user manually
exports.addPoints = async (req, res) => {
  try {
    const { points } = req.body;
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const balanceBefore = user.totalPoints;
    user.totalPoints += Number(points);
    await user.save();

    const transaction = new Transaction({
      user: user._id,
      type: points >= 0 ? 'POINTS_ADDED' : 'POINTS_DEDUCTED',
      amount: points,
      balanceBefore,
      balanceAfter: user.totalPoints,
      description: points >= 0 ? `Admin added ${points} points` : `Admin deducted ${Math.abs(points)} points`
    });
    await transaction.save();

    res.status(200).json(user);
  } catch (error) {
    res.status(500).json({ message: 'Error adding points', error: error.message });
  }
};
