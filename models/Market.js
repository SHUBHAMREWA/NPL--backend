const mongoose = require('mongoose');

const MarketSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    unique: true
  },
  category: {
    type: String,
    enum: ['Day Chart', 'Night Chart'],
    required: true
  },
  openTime: {
    type: String, // HH:mm format
    required: true
  },
  closeTime: {
    type: String, // HH:mm format
    required: true
  },
  status: {
    type: String,
    enum: ['Upcoming', 'Open', 'Closed', 'Result Published'],
    default: 'Upcoming'
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, { timestamps: true });

module.exports = mongoose.model('Market', MarketSchema);
