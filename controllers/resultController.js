const Result = require('../models/Result');
const Market = require('../models/Market');
const Prediction = require('../models/Prediction');
const Settings = require('../models/Settings');
const { calculateBettingResults, calculateForwardResults } = require('./bettingController');

exports.publishResult = async (req, res) => {
  try {
    const { market, date, openPana, closePana } = req.body;

    if (!market || !date) {
      return res.status(400).json({ message: 'Market and Date are required' });
    }

    let resultDoc = await Result.findOne({ market, date });

    let openDigit = null;
    if (openPana && openPana.length === 3) {
      openDigit = openPana.split('').reduce((a, b) => parseInt(a) + parseInt(b), 0) % 10;
    }

    let closeDigit = null;
    if (closePana && closePana.length === 3) {
      closeDigit = closePana.split('').reduce((a, b) => parseInt(a) + parseInt(b), 0) % 10;
    }

    if (!resultDoc) {
      resultDoc = new Result({
        market,
        date,
        openPana: openPana || "",
        openDigit,
        closePana: closePana || "",
        closeDigit,
        jodi: (openDigit !== null && closeDigit !== null) ? `${openDigit}${closeDigit}` : ""
      });
    } else {
      if (openPana) {
        resultDoc.openPana = openPana;
        resultDoc.openDigit = openDigit;
      }
      if (closePana) {
        resultDoc.closePana = closePana;
        resultDoc.closeDigit = closeDigit;
      }
      if (resultDoc.openDigit !== null && resultDoc.closeDigit !== null) {
        resultDoc.jodi = `${resultDoc.openDigit}${resultDoc.closeDigit}`;
      }
    }

    await resultDoc.save();

    // Fetch payout rates from DB (fallback to defaults)
    let rates = await Settings.findOne();
    if (!rates) rates = { ank: 9.5, jodi: 95, panelSP: 150, panelDP: 300, panelTP: 500, halfSangam: 1000, fullSangam: 10000 };

    // Check all pending OLD predictions (legacy) for this market and date
    const predictions = await Prediction.find({ market, date, isCorrect: null });
    
    const predictionsToSave = [];
    for (const pred of predictions) {
      let isCorrect = null;
      let multiplier = 0;

      switch (pred.predictionType) {
        case 'Single Digit Prediction (ANK)':
          multiplier = rates.ank;
          if (pred.session === 'Open' && resultDoc.openDigit !== null) {
            isCorrect = (parseInt(pred.predictedValue) === resultDoc.openDigit);
          } else if (pred.session === 'Close' && resultDoc.closeDigit !== null) {
            isCorrect = (parseInt(pred.predictedValue) === resultDoc.closeDigit);
          }
          break;
        case 'JODI Prediction':
          multiplier = rates.jodi;
          if (resultDoc.openDigit !== null && resultDoc.closeDigit !== null) {
            isCorrect = (pred.predictedValue === resultDoc.jodi);
          }
          break;
        case 'PANEL SP':
          multiplier = rates.panelSP;
          if (pred.session === 'Open' && resultDoc.openPana) {
            isCorrect = (pred.predictedValue === resultDoc.openPana);
          } else if (pred.session === 'Close' && resultDoc.closePana) {
            isCorrect = (pred.predictedValue === resultDoc.closePana);
          }
          break;
        case 'PANEL DP':
          multiplier = rates.panelDP;
          if (pred.session === 'Open' && resultDoc.openPana) {
            isCorrect = (pred.predictedValue === resultDoc.openPana);
          } else if (pred.session === 'Close' && resultDoc.closePana) {
            isCorrect = (pred.predictedValue === resultDoc.closePana);
          }
          break;
        case 'PANEL TP':
          multiplier = rates.panelTP;
          if (pred.session === 'Open' && resultDoc.openPana) {
            isCorrect = (pred.predictedValue === resultDoc.openPana);
          } else if (pred.session === 'Close' && resultDoc.closePana) {
            isCorrect = (pred.predictedValue === resultDoc.closePana);
          }
          break;
        case 'HALF SANGAM':
          multiplier = rates.halfSangam;
          if (resultDoc.openPana && resultDoc.closeDigit !== null && resultDoc.openDigit !== null && resultDoc.closePana) {
            const parts = pred.predictedValue.split('-');
            if (parts.length === 2) {
              const [left, right] = parts;
              if (left.length === 3) {
                isCorrect = (left === resultDoc.openPana && parseInt(right) === resultDoc.closeDigit);
              } else {
                isCorrect = (parseInt(left) === resultDoc.openDigit && right === resultDoc.closePana);
              }
            }
          }
          break;
        case 'FULL SANGAM':
          multiplier = rates.fullSangam;
          if (resultDoc.openPana && resultDoc.closePana) {
            const parts = pred.predictedValue.split('-');
            if (parts.length === 2) {
              isCorrect = (parts[0] === resultDoc.openPana && parts[1] === resultDoc.closePana);
            }
          }
          break;
      }

      if (isCorrect !== null) {
        pred.isCorrect = isCorrect;
        pred.pointsWon = isCorrect ? (pred.pointsPlayed * multiplier) : 0;
        predictionsToSave.push(pred);
      }
    }

    if (predictionsToSave.length > 0) {
      await Promise.all(predictionsToSave.map(p => p.save()));
    }

    // Also calculate results for new BettingHistory records and forward records
    await Promise.all([
      calculateBettingResults(market, date, resultDoc),
      calculateForwardResults(market, date, resultDoc)
    ]);

    // Lock the result after calculations are complete
    resultDoc.isLocked = true;
    await resultDoc.save();

    res.status(201).json(resultDoc);
  } catch (error) {
    res.status(500).json({ message: 'Error publishing result', error: error.message });
  }
};

exports.getAllResults = async (req, res) => {
  try {
    const results = await Result.find().populate('market').sort({ date: -1, createdAt: -1 }).lean();
    res.status(200).json(results);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching results', error: error.message });
  }
};

exports.getSingleResult = async (req, res) => {
  try {
    const { market, date } = req.query;
    const result = await Result.findOne({ market, date }).lean();
    res.status(200).json(result);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching result', error: error.message });
  }
};

// Get markets with no result published for today
exports.getPendingResults = async (req, res) => {
  try {
    const { date } = req.query;
    const getISTDate = () => {
      const d = new Date();
      const diffMs = (d.getTimezoneOffset() + 330) * 60000;
      return new Date(d.getTime() + diffMs);
    };
    const targetDate = date || getISTDate().toISOString().split('T')[0];

    const markets = await Market.find().lean();
    const results = await Result.find({ date: targetDate }).populate('market').lean();

    const resultMarketIds = new Set(results.map(r => r.market?._id?.toString()));

    const pendingMarkets = markets.filter(m => !resultMarketIds.has(m._id.toString()));

    res.status(200).json({
      date: targetDate,
      pending: pendingMarkets,
      published: results
    });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching pending results', error: error.message });
  }
};
