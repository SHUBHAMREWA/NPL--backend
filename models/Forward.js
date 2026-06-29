const mongoose = require('mongoose');

const ForwardBetSchema = new mongoose.Schema({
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
  predictedValue: { type: String, required: true },
  session: { type: String, enum: ['Open', 'Close'], default: 'Open' },
  amount: { type: Number, required: true, min: 1 },
  isCorrect: { type: Boolean, default: null },
  pointsWon: { type: Number, default: 0 }
}, { _id: true });

const ForwardSchema = new mongoose.Schema({
  market: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Market',
    required: true
  },
  date: {
    type: String, // YYYY-MM-DD
    required: true
  },
  bets: [ForwardBetSchema],
  totalAmount: {
    type: Number,
    default: 0
  },
  commissionPct: {
    type: Number,
    default: 0,
    min: 0,
    max: 100
  },
  commissionAmount: {
    type: Number,
    default: 0
  },
  netForwarded: {
    type: Number,
    default: 0
  },
  forwardedTo: {
    type: String,
    required: true
  },
  notes: {
    type: String,
    default: ''
  },
  status: {
    type: String,
    enum: ['Pending', 'Settled'],
    default: 'Pending'
  },
  totalPointsWon: {
    type: Number,
    default: 0
  }
}, { timestamps: true });

// Auto-calculate amounts before save.
// CRITICAL: Commission is strictly calculated on the total amount played (sum of bet play amounts)
// regardless of whether individual bets win or lose, satisfying user requirements.
ForwardSchema.pre('save', async function() {
  this.totalAmount = this.bets.reduce((sum, b) => sum + b.amount, 0);
  this.commissionAmount = Math.floor(this.totalAmount * (this.commissionPct / 100));
  this.netForwarded = this.totalAmount - this.commissionAmount;
  this.totalPointsWon = this.bets.reduce((sum, b) => sum + (b.pointsWon || 0), 0);
});

// Performance indexes — speeds up forwards listing and filtering
ForwardSchema.index({ date: 1, market: 1 });
ForwardSchema.index({ date: 1, status: 1 });

module.exports = mongoose.model('Forward', ForwardSchema);
