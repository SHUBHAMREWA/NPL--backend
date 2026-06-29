const mongoose = require('mongoose');

const SettingsSchema = new mongoose.Schema({
  ank: {
    type: Number,
    default: 9.5
  },
  jodi: {
    type: Number,
    default: 95
  },
  panelSP: {
    type: Number,
    default: 150
  },
  panelDP: {
    type: Number,
    default: 300
  },
  panelTP: {
    type: Number,
    default: 500
  },
  halfSangam: {
    type: Number,
    default: 1000
  },
  fullSangam: {
    type: Number,
    default: 10000
  }
}, { timestamps: true });

module.exports = mongoose.model('Settings', SettingsSchema);
