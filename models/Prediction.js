const mongoose = require('mongoose');

const PredictionSchema = new mongoose.Schema({
  userName: {
    type: String,
    required: true
  },
  mobileNumber: {
    type: String,
    required: true
  },
  market: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Market',
    required: true
  },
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
    type: String, // E.g., "6", "69", "123", "123-9", "123-450"
    required: true
  },
  pointsPlayed: {
    type: Number,
    required: true
  },
  pointsWon: {
    type: Number,
    default: 0
  },
  session: {
    type: String,
    enum: ['Open', 'Close'],
    default: 'Open'
  },
  isCorrect: {
    type: Boolean,
    default: null // null is pending
  },
  date: {
    type: String, // format YYYY-MM-DD
    required: true
  }
}, { timestamps: true });

// Performance index — speeds up result calculation queries
PredictionSchema.index({ market: 1, date: 1, isCorrect: 1 });

module.exports = mongoose.model('Prediction', PredictionSchema);
