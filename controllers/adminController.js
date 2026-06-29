const Admin = require('../models/Admin');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

// Register Admin (First time setup only, or hidden endpoint)
exports.register = async (req, res) => {
  try {
    const { email, password } = req.body;
    const existingAdmin = await Admin.findOne({ email });
    if (existingAdmin) return res.status(400).json({ message: 'Admin already exists' });

    const hashedPassword = await bcrypt.hash(password, 10);
    const newAdmin = new Admin({ email, password: hashedPassword });
    await newAdmin.save();

    res.status(201).json({ message: 'Admin registered successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// Login Admin
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const admin = await Admin.findOne({ email });
    if (!admin) return res.status(404).json({ message: 'Admin not found' });

    const isMatch = await bcrypt.compare(password, admin.password);
    if (!isMatch) return res.status(400).json({ message: 'Invalid credentials' });

    const token = jwt.sign({ id: admin._id }, process.env.JWT_SECRET, { expiresIn: '1d' });
    res.status(200).json({ token, admin: { email: admin.email } });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// Dashboard Stats
exports.getDashboardStats = async (req, res) => {
  try {
    const Market = require('../models/Market');
    const Prediction = require('../models/Prediction');
    const User = require('../models/User');
    const BettingHistory = require('../models/BettingHistory');

    const [
      totalMarkets,
      activeMarkets,
      totalPredictions,
      totalUsers,
      totalBettingRecords,
      pendingBets
    ] = await Promise.all([
      Market.countDocuments(),
      Market.countDocuments({ status: { $in: ['Upcoming', 'Open'] } }),
      Prediction.countDocuments(),
      User.countDocuments(),
      BettingHistory.countDocuments(),
      BettingHistory.countDocuments({ status: 'Pending' })
    ]);
    
    res.status(200).json({
      totalMarkets,
      activeMarkets,
      totalPredictions,
      totalUsers,
      totalBettingRecords,
      pendingBets,
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};
