const Forward = require('../models/Forward');
const Result = require('../models/Result');
const { calculateForwardResults } = require('./bettingController');

// Create a new forward entry
exports.createForward = async (req, res) => {
  try {
    const { market, date, bets, commissionPct, forwardedTo, notes } = req.body;

    if (!market || !date || !bets || bets.length === 0 || !forwardedTo) {
      return res.status(400).json({ message: 'Market, date, bets, and forwardedTo are required.' });
    }

    const forward = new Forward({
      market,
      date,
      bets,
      commissionPct: commissionPct || 0,
      forwardedTo,
      notes: notes || ''
    });

    await forward.save();

    // Check if result is already announced/published for this market and date
    const resultDoc = await Result.findOne({ market, date });
    if (resultDoc) {
      await calculateForwardResults(market, date, resultDoc);
      // Reload forward entry to get updated points/winnings after calculation
      const updatedForward = await Forward.findById(forward._id).populate('market', 'name category');
      return res.status(201).json(updatedForward);
    }

    await forward.populate('market', 'name category');
    res.status(201).json(forward);
  } catch (error) {
    res.status(500).json({ message: 'Error creating forward entry', error: error.message });
  }
};

// Get all forwards (with optional filters)
exports.getAllForwards = async (req, res) => {
  try {
    const { date, marketId, status } = req.query;
    const filter = {};
    if (date) filter.date = date;
    if (marketId) filter.market = marketId;
    if (status) filter.status = status;

    const forwards = await Forward.find(filter)
      .populate('market', 'name category')
      .sort({ createdAt: -1 })
      .lean();

    res.status(200).json(forwards);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching forwards', error: error.message });
  }
};

// Update a forward entry
exports.updateForward = async (req, res) => {
  try {
    const { status, commissionPct, forwardedTo, notes } = req.body;
    const forward = await Forward.findById(req.params.id);
    if (!forward) return res.status(404).json({ message: 'Forward entry not found' });

    if (status !== undefined) forward.status = status;
    if (commissionPct !== undefined) forward.commissionPct = Number(commissionPct);
    if (forwardedTo !== undefined) forward.forwardedTo = forwardedTo;
    if (notes !== undefined) forward.notes = notes;

    await forward.save();
    await forward.populate('market', 'name category');
    res.status(200).json(forward);
  } catch (error) {
    res.status(500).json({ message: 'Error updating forward', error: error.message });
  }
};

// Delete a forward entry
exports.deleteForward = async (req, res) => {
  try {
    const forward = await Forward.findByIdAndDelete(req.params.id);
    if (!forward) return res.status(404).json({ message: 'Forward entry not found' });
    res.status(200).json({ message: 'Forward entry deleted successfully.' });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting forward', error: error.message });
  }
};
