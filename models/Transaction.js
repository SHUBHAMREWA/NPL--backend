const mongoose = require('mongoose');

const TransactionSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  type: {
    type: String,
    enum: ['BET_PLACED', 'WIN_CREDIT', 'POINTS_ADDED', 'POINTS_DEDUCTED', 'BET_CANCELLED', 'POINTS_EDITED'],
    required: true
  },
  amount: {
    type: Number,
    required: true
  },
  balanceBefore: {
    type: Number,
    required: true
  },
  balanceAfter: {
    type: Number,
    required: true
  },
  description: {
    type: String,
    default: ''
  },
  relatedRecord: {
    type: mongoose.Schema.Types.ObjectId,
    default: null
  }
}, { timestamps: true });

// Performance index — speeds up user transaction history queries
TransactionSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model('Transaction', TransactionSchema);
