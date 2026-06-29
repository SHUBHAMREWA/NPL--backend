const Market = require('../models/Market');

exports.createMarket = async (req, res) => {
  try {
    const newMarket = new Market(req.body);
    await newMarket.save();
    res.status(201).json(newMarket);
  } catch (error) {
    res.status(500).json({ message: 'Error creating market', error: error.message });
  }
};

exports.getAllMarkets = async (req, res) => {
  try {
    const markets = await Market.find().sort({ createdAt: -1 }).lean();
    res.status(200).json(markets);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching markets', error: error.message });
  }
};

exports.updateMarket = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, category, openTime, closeTime, status, isActive } = req.body;
    const market = await Market.findByIdAndUpdate(id, { name, category, openTime, closeTime, status, isActive }, { new: true });
    if (!market) return res.status(404).json({ message: 'Market not found' });
    res.status(200).json(market);
  } catch (error) {
    res.status(500).json({ message: 'Error updating market', error: error.message });
  }
};

exports.updateMarketStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const market = await Market.findByIdAndUpdate(id, { status }, { new: true });
    if (!market) return res.status(404).json({ message: 'Market not found' });
    res.status(200).json(market);
  } catch (error) {
    res.status(500).json({ message: 'Error updating market', error: error.message });
  }
};

exports.deleteMarket = async (req, res) => {
  try {
    const { id } = req.params;
    await Market.findByIdAndDelete(id);
    res.status(200).json({ message: 'Market deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting market', error: error.message });
  }
};
