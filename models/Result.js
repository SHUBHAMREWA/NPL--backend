const mongoose = require('mongoose');

const ResultSchema = new mongoose.Schema({
  market: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Market',
    required: true
  },
  date: {
    type: String, // format YYYY-MM-DD
    required: true
  },
  openPana: {
    type: String, // 3 digits, e.g., "123"
    default: ""
  },
  openDigit: {
    type: Number, // (1+2+3)%10 = 6
    default: null
  },
  closePana: {
    type: String, // 3 digits, e.g., "450"
    default: ""
  },
  closeDigit: {
    type: Number, // (4+5+0)%10 = 9
    default: null
  },
  jodi: {
    type: String, // "69"
    default: ""
  },
  isLocked: {
    type: Boolean,
    default: false
  }
}, { timestamps: true });

// Performance index — unique result per market per date
ResultSchema.index({ market: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('Result', ResultSchema);
