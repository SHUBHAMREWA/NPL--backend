const Prediction = require('../models/Prediction');
const Market = require('../models/Market');

exports.createPrediction = async (req, res) => {
  try {
    const { userName, mobileNumber, market, predictionType, predictedValue, pointsPlayed, session, date } = req.body;
    
    // Check if market exists and is open
    const marketDoc = await Market.findById(market);
    if (!marketDoc) return res.status(404).json({ message: 'Market not found' });
    if (marketDoc.status !== 'Open') {
      return res.status(400).json({ message: 'Market is not open for predictions' });
    }

    const newPrediction = new Prediction({
      userName,
      mobileNumber,
      market,
      predictionType,
      predictedValue,
      pointsPlayed,
      session,
      date: date || (() => {
        const d = new Date();
        const diffMs = (d.getTimezoneOffset() + 330) * 60000;
        return new Date(d.getTime() + diffMs).toISOString().split('T')[0];
      })()
    });

    await newPrediction.save();
    res.status(201).json(newPrediction);
  } catch (error) {
    res.status(500).json({ message: 'Error creating prediction', error: error.message });
  }
};

exports.getAllPredictions = async (req, res) => {
  try {
    const predictions = await Prediction.find().populate('market', 'name category').sort({ createdAt: -1 }).lean();
    res.status(200).json(predictions);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching predictions', error: error.message });
  }
};

exports.getLeaderboard = async (req, res) => {
  try {
    const leaderboard = await Prediction.aggregate([
      {
        $group: {
          _id: "$mobileNumber",
          userName: { $first: "$userName" },
          totalPoints: { $sum: "$pointsWon" },
          totalPredictions: { $sum: 1 },
          correctPredictions: {
            $sum: {
              $cond: [{ $eq: ["$isCorrect", true] }, 1, 0]
            }
          }
        }
      },
      { $sort: { totalPoints: -1 } }
    ]);
    res.status(200).json(leaderboard);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching leaderboard', error: error.message });
  }
};
