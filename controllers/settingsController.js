const Settings = require('../models/Settings');

// Get current payout rates (creates default if not exists)
exports.getSettings = async (req, res) => {
  try {
    let settings = await Settings.findOne();
    if (!settings) {
      settings = await Settings.create({});
    }
    res.status(200).json(settings);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching settings', error: error.message });
  }
};

// Update payout rates
exports.updateSettings = async (req, res) => {
  try {
    const { ank, jodi, panelSP, panelDP, panelTP, halfSangam, fullSangam } = req.body;

    let settings = await Settings.findOne();
    if (!settings) {
      settings = new Settings({});
    }

    if (ank !== undefined) settings.ank = Number(ank);
    if (jodi !== undefined) settings.jodi = Number(jodi);
    if (panelSP !== undefined) settings.panelSP = Number(panelSP);
    if (panelDP !== undefined) settings.panelDP = Number(panelDP);
    if (panelTP !== undefined) settings.panelTP = Number(panelTP);
    if (halfSangam !== undefined) settings.halfSangam = Number(halfSangam);
    if (fullSangam !== undefined) settings.fullSangam = Number(fullSangam);

    await settings.save();
    res.status(200).json(settings);
  } catch (error) {
    res.status(500).json({ message: 'Error updating settings', error: error.message });
  }
};
