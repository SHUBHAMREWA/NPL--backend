const mongoose = require('mongoose');

// Each individual bet entry in the betting slip
const BetEntrySchema = new mongoose.Schema({
  predictionType: {
    type: String,
    enum: [
      'Single Digit Prediction (ANK)',
      'JODI Prediction',
      'PANEL SP',
      'PANEL DP',
      'PANEL TP',
      'HALF SANGAM',
      'FULL SANGAM'
    ],
    required: true
  },
  predictedValue: {
    type: String,
    required: true
  },
  session: {
    type: String,
    enum: ['Open', 'Close'],
    default: 'Open'
  },
  amount: {
    type: Number,
    required: true,
    min: 1
  },
  isCorrect: {
    type: Boolean,
    default: null // null = pending
  },
  pointsWon: {
    type: Number,
    default: 0
  }
}, { _id: true });

const BettingHistorySchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  market: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Market',
    required: true
  },
  date: {
    type: String, // YYYY-MM-DD
    required: true
  },
  bets: [BetEntrySchema],
  totalAmountPlayed: {
    type: Number,
    default: 0
  },
  totalPointsWon: {
    type: Number,
    default: 0
  },
  status: {
    type: String,
    enum: ['Pending', 'Calculated'],
    default: 'Pending'
  }
}, { timestamps: true });

// Auto-calculate totalAmountPlayed before saving (Mongoose v9 async style)
BettingHistorySchema.pre('save', async function() {
  this.totalAmountPlayed = this.bets.reduce((sum, bet) => sum + (bet.amount || 0), 0);
  this.totalPointsWon = this.bets.reduce((sum, bet) => sum + (bet.pointsWon || 0), 0);
});

// Performance indexes — speeds up queries by 3x-10x
BettingHistorySchema.index({ user: 1, date: 1 });
BettingHistorySchema.index({ market: 1, date: 1 });
BettingHistorySchema.index({ date: 1, status: 1 });

module.exports = mongoose.model('BettingHistory', BettingHistorySchema);
