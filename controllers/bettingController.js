const BettingHistory = require('../models/BettingHistory');
const User = require('../models/User');
const Market = require('../models/Market');
const Settings = require('../models/Settings');
const Transaction = require('../models/Transaction');
const Forward = require('../models/Forward');

// Helper to calculate automatic status
const getISTDate = () => {
  const d = new Date();
  const diffMs = (d.getTimezoneOffset() + 330) * 60000;
  return new Date(d.getTime() + diffMs);
};

const getMarketAutomaticStatus = (market, now) => {
  if (!now) now = getISTDate();
  if (!market) return 'Closed';
  if (market.isActive === false) return 'Disabled';
  if (!market.openTime || !market.closeTime) return 'Closed';
  
  const parseTime = (timeStr) => {
    const [h, m] = timeStr.split(':').map(Number);
    return { h, m };
  };
  
  const getTimestamps = (startDate) => {
    const open = parseTime(market.openTime);
    const close = parseTime(market.closeTime);
    
    const openDt = new Date(startDate);
    openDt.setHours(open.h, open.m, 0, 0);
    
    const closeDt = new Date(startDate);
    const crossesMidnight = (close.h * 60 + close.m) < (open.h * 60 + open.m);
    if (crossesMidnight) {
      closeDt.setDate(closeDt.getDate() + 1);
    }
    closeDt.setHours(close.h, close.m, 0, 0);
    
    const resultDt = new Date(closeDt);
    resultDt.setMinutes(resultDt.getMinutes() + 10);
    
    return { openDt, closeDt, resultDt };
  };
  
  // Candidate A: Yesterday
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const candA = getTimestamps(yesterday);
  
  // Candidate B: Today
  const candB = getTimestamps(now);
  
  let activeTimestamps;
  if (now >= candA.openDt && now < candA.resultDt) {
    activeTimestamps = candA;
  } else {
    activeTimestamps = candB;
  }
  
  const { openDt, closeDt, resultDt } = activeTimestamps;
  
  if (now < openDt) {
    return 'Open & Close Running';
  } else if (now >= openDt && now < closeDt) {
    return 'Open Stop, Close Running';
  } else if (now >= closeDt && now < resultDt) {
    return 'Open & Close Both Stop';
  } else {
    return 'Result Announced';
  }
};

// Place bets (admin records bets for a user)
exports.placeBets = async (req, res) => {
  try {
    const { userId, marketId, date, bets } = req.body;

    if (!userId || !marketId || !date || !bets || bets.length === 0) {
      return res.status(400).json({ message: 'User, market, date and bets are required' });
    }

    // Validate user and market exists in parallel
    const [user, market] = await Promise.all([
      User.findById(userId),
      Market.findById(marketId)
    ]);
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (!user.isActive) return res.status(400).json({ message: 'User account is inactive' });
    if (!market) return res.status(404).json({ message: 'Market not found' });

    // Check market automatic status - time barrier removed per admin requirements


    // Calculate total amount for all bets
    const totalAmount = bets.reduce((sum, bet) => sum + (bet.amount || 0), 0);

    // Check if user has enough points
    if (user.totalPoints < totalAmount) {
      return res.status(400).json({ 
        message: `Insufficient points. User has ${user.totalPoints} points but total bet amount is ${totalAmount}.` 
      });
    }

    // Deduct points from user immediately
    const balanceBefore = user.totalPoints;
    user.totalPoints = (user.totalPoints || 0) - totalAmount;
    user.totalBets = (user.totalBets || 0) + bets.length;
    await user.save();

    // Create betting history record
    const bettingRecord = new BettingHistory({
      user: userId,
      market: marketId,
      date,
      bets: bets.map(bet => ({
        predictionType: bet.predictionType,
        predictedValue: bet.predictedValue,
        session: bet.session || 'Open',
        amount: bet.amount,
        isCorrect: null,
        pointsWon: 0
      }))
    });

    await bettingRecord.save();
    
    // Save Transaction Log
    const transaction = new Transaction({
      user: userId,
      type: 'BET_PLACED',
      amount: -totalAmount,
      balanceBefore,
      balanceAfter: user.totalPoints,
      description: `Placed bets on market: ${market.name}`,
      relatedRecord: bettingRecord._id
    });
    await transaction.save();

    // Populate and return in a single database roundtrip
    await bettingRecord.populate([
      { path: 'user', select: 'userName mobileNumber totalPoints' },
      { path: 'market', select: 'name category openTime closeTime' }
    ]);

    res.status(201).json(bettingRecord);
  } catch (error) {
    res.status(500).json({ message: 'Error placing bets', error: error.message });
  }
};

// Get all betting history (admin)
exports.getAllBettingHistory = async (req, res) => {
  try {
    const { userId, date, marketId } = req.query;
    const filter = {};
    if (userId) filter.user = userId;
    if (date) filter.date = date;
    if (marketId) filter.market = marketId;

    const history = await BettingHistory.find(filter)
      .populate('user', 'userName mobileNumber totalPoints')
      .populate('market', 'name category openTime closeTime status')
      .sort({ createdAt: -1 })
      .lean();

    res.status(200).json(history);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching betting history', error: error.message });
  }
};

// Get betting history for a specific user
exports.getUserBettingHistory = async (req, res) => {
  try {
    const history = await BettingHistory.find({ user: req.params.userId })
      .populate('market', 'name category openTime closeTime')
      .sort({ createdAt: -1 })
      .lean();

    res.status(200).json(history);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching user betting history', error: error.message });
  }
};

// Cancel (delete) a bet record (pending or calculated)
exports.cancelBet = async (req, res) => {
  try {
    const record = await BettingHistory.findById(req.params.id)
      .populate('market')
      .populate('user');
    if (!record) return res.status(404).json({ message: 'Bet record not found' });

    // Check market is still open - time barrier removed per admin requirements

    // Refund points to user (and claw back any winnings if calculated)
    const user = record.user;
    if (user) {
      const balanceBefore = user.totalPoints;
      const amountPlayed = record.totalAmountPlayed || 0;
      const pointsWon = record.totalPointsWon || 0;
      const netRefund = amountPlayed - pointsWon;

      user.totalPoints = (user.totalPoints || 0) + netRefund;
      user.totalBets = Math.max(0, (user.totalBets || 0) - record.bets.length);

      if (record.status === 'Calculated') {
        const winsCount = record.bets.filter(b => b.isCorrect === true).length;
        user.totalWins = Math.max(0, (user.totalWins || 0) - winsCount);
        user.totalPointsWon = Math.max(0, (user.totalPointsWon || 0) - pointsWon);
      }
      await user.save();

      // Log transaction for the point adjustment
      const transaction = new Transaction({
        user: user._id,
        type: 'BET_CANCELLED',
        amount: netRefund,
        balanceBefore,
        balanceAfter: user.totalPoints,
        description: record.status === 'Calculated'
          ? `Deleted calculated bets on market: ${record.market?.name || ''} (Refunded: ${amountPlayed} pts, Clawed back win: ${pointsWon} pts)`
          : `Cancelled bets on market: ${record.market?.name || ''}`
      });
      await transaction.save();
    }

    // Delete all previous transactions related to this record to keep history clean
    await Transaction.deleteMany({ relatedRecord: record._id });

    await BettingHistory.findByIdAndDelete(req.params.id);
    res.status(200).json({ message: 'Bet record deleted and points adjusted successfully.' });
  } catch (error) {
    res.status(500).json({ message: 'Error cancelling bet', error: error.message });
  }
};

// Edit a pending bet record before market closes
exports.editBet = async (req, res) => {
  try {
    const { bets } = req.body;
    if (!bets || bets.length === 0) {
      return res.status(400).json({ message: 'Bets are required for edit' });
    }

    const record = await BettingHistory.findById(req.params.id)
      .populate('market')
      .populate('user');
    if (!record) return res.status(404).json({ message: 'Bet record not found' });
    if (record.status === 'Calculated') {
      return res.status(400).json({ message: 'Cannot edit a bet that has already been calculated.' });
    }

    // Check market is still open - time barrier removed per admin requirements


    const user = record.user;
    if (!user) return res.status(404).json({ message: 'User not found' });

    const oldTotalAmount = record.totalAmountPlayed;
    const newTotalAmount = bets.reduce((sum, b) => sum + (b.amount || 0), 0);
    const difference = newTotalAmount - oldTotalAmount;

    // Check points
    if (difference > 0 && user.totalPoints < difference) {
      return res.status(400).json({
        message: `Insufficient points. Required additional ${difference} points, but user has only ${user.totalPoints} points.`
      });
    }

    // Update user points
    const balanceBefore = user.totalPoints;
    user.totalPoints = (user.totalPoints || 0) - difference;
    // Adjust totalBets count if number of bets changed
    user.totalBets = Math.max(0, (user.totalBets || 0) - record.bets.length + bets.length);
    await user.save();

    // Update record
    record.bets = bets.map(bet => ({
      predictionType: bet.predictionType,
      predictedValue: bet.predictedValue,
      session: bet.session || 'Open',
      amount: bet.amount,
      isCorrect: null,
      pointsWon: 0
    }));

    await record.save();

    // Log transaction
    const transaction = new Transaction({
      user: user._id,
      type: 'POINTS_EDITED',
      amount: -difference,
      balanceBefore,
      balanceAfter: user.totalPoints,
      description: `Modified bets on market: ${record.market?.name || ''}. Difference: ${-difference} pts`,
      relatedRecord: record._id
    });
    await transaction.save();

    // Populate and return in a single database roundtrip
    await record.populate([
      { path: 'user', select: 'userName mobileNumber totalPoints' },
      { path: 'market', select: 'name category openTime closeTime' }
    ]);

    res.status(200).json(record);
  } catch (error) {
    res.status(500).json({ message: 'Error editing bet', error: error.message });
  }
};


// Calculate results for betting history when result is published
// This is called by resultController after publishing a result
exports.calculateBettingResults = async (marketId, date, resultDoc) => {
  try {
    const bettingRecords = await BettingHistory.find({ market: marketId, date }).populate('market');
    if (!bettingRecords || bettingRecords.length === 0) return;

    // Fetch payout rates from DB (fallback to defaults)
    let rates = await Settings.findOne();
    if (!rates) rates = { ank: 9.5, jodi: 95, panelSP: 150, panelDP: 300, panelTP: 500, halfSangam: 1000, fullSangam: 10000 };

    // Fetch all involved users in a single batch query
    const userIds = [...new Set(bettingRecords.map(r => r.user.toString()))];
    const users = await User.find({ _id: { $in: userIds } });
    const userMap = new Map(users.map(u => [u._id.toString(), u]));

    const recordsToSave = [];
    const usersToSave = new Set();
    const transactionsToInsert = [];

    for (const record of bettingRecords) {
      let recordHasResult = false;
      const prevPointsWon = record.totalPointsWon || 0;
      const prevWinsCount = record.bets.filter(b => b.isCorrect === true).length;

      for (const bet of record.bets) {
        let isCorrect = null;
        let multiplier = 0;

        switch (bet.predictionType) {
          case 'Single Digit Prediction (ANK)':
            multiplier = rates.ank;
            if (bet.session === 'Open' && resultDoc.openDigit !== null) {
              isCorrect = (parseInt(bet.predictedValue) === resultDoc.openDigit);
            } else if (bet.session === 'Close' && resultDoc.closeDigit !== null) {
              isCorrect = (parseInt(bet.predictedValue) === resultDoc.closeDigit);
            }
            break;
          case 'JODI Prediction':
            multiplier = rates.jodi;
            if (resultDoc.openDigit !== null && resultDoc.closeDigit !== null) {
              isCorrect = (bet.predictedValue === resultDoc.jodi);
            }
            break;
          case 'PANEL SP':
            multiplier = rates.panelSP;
            if (bet.session === 'Open' && resultDoc.openPana) {
              isCorrect = (bet.predictedValue === resultDoc.openPana);
            } else if (bet.session === 'Close' && resultDoc.closePana) {
              isCorrect = (bet.predictedValue === resultDoc.closePana);
            }
            break;
          case 'PANEL DP':
            multiplier = rates.panelDP;
            if (bet.session === 'Open' && resultDoc.openPana) {
              isCorrect = (bet.predictedValue === resultDoc.openPana);
            } else if (bet.session === 'Close' && resultDoc.closePana) {
              isCorrect = (bet.predictedValue === resultDoc.closePana);
            }
            break;
          case 'PANEL TP':
            multiplier = rates.panelTP;
            if (bet.session === 'Open' && resultDoc.openPana) {
              isCorrect = (bet.predictedValue === resultDoc.openPana);
            } else if (bet.session === 'Close' && resultDoc.closePana) {
              isCorrect = (bet.predictedValue === resultDoc.closePana);
            }
            break;
          case 'HALF SANGAM':
            multiplier = rates.halfSangam;
            if (resultDoc.openPana && resultDoc.closeDigit !== null && resultDoc.openDigit !== null && resultDoc.closePana) {
              const parts = bet.predictedValue.split('-');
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
              const parts = bet.predictedValue.split('-');
              if (parts.length === 2) {
                isCorrect = (parts[0] === resultDoc.openPana && parts[1] === resultDoc.closePana);
              }
            }
            break;
        }

        if (isCorrect !== null) {
          bet.isCorrect = isCorrect;
          bet.pointsWon = isCorrect ? Math.floor(bet.amount * multiplier) : 0;
          recordHasResult = true;
        }
      }

      if (recordHasResult) {
        record.totalPointsWon = record.bets.reduce((s, b) => s + (b.pointsWon || 0), 0);
        record.status = 'Calculated';
        recordsToSave.push(record);

        const newWinsCount = record.bets.filter(b => b.isCorrect === true).length;
        const winsDifference = newWinsCount - prevWinsCount;
        const pointDifference = record.totalPointsWon - prevPointsWon;

        // Correct user points if there is a difference
        if (pointDifference !== 0 || winsDifference !== 0) {
          const user = userMap.get(record.user.toString());
          if (user) {
            const balanceBefore = user.totalPoints;
            user.totalPoints = (user.totalPoints || 0) + pointDifference;
            user.totalPointsWon = Math.max(0, (user.totalPointsWon || 0) + pointDifference);
            user.totalWins = Math.max(0, (user.totalWins || 0) + winsDifference);
            usersToSave.add(user);

            if (pointDifference !== 0) {
              transactionsToInsert.push({
                user: user._id,
                type: pointDifference > 0 ? 'WIN_CREDIT' : 'POINTS_DEDUCTED',
                amount: pointDifference,
                balanceBefore,
                balanceAfter: user.totalPoints,
                description: pointDifference > 0 
                  ? `Result correction: additional winnings credited for market: ${record.market?.name || ''}`
                  : `Result correction: excess winnings deducted for market: ${record.market?.name || ''}`,
                relatedRecord: record._id
              });
            }
          }
        }
      }
    }

    // Execute all database updates concurrently in batch
    await Promise.all([
      ...recordsToSave.map(r => r.save()),
      ...[...usersToSave].map(u => u.save()),
      transactionsToInsert.length > 0 ? Transaction.insertMany(transactionsToInsert) : Promise.resolve()
    ]);

  } catch (error) {
    console.error('Error calculating betting results:', error);
  }
};

// Calculate results for forward entries when result is published
exports.calculateForwardResults = async (marketId, date, resultDoc) => {
  try {
    const forwards = await Forward.find({ market: marketId, date });
    if (!forwards || forwards.length === 0) return;

    // Fetch payout rates from DB (fallback to defaults)
    let rates = await Settings.findOne();
    if (!rates) rates = { ank: 9.5, jodi: 95, panelSP: 150, panelDP: 300, panelTP: 500, halfSangam: 1000, fullSangam: 10000 };

    for (const f of forwards) {
      for (const bet of f.bets) {
        let isCorrect = null;
        let multiplier = 0;

        switch (bet.predictionType) {
          case 'Single Digit Prediction (ANK)':
            multiplier = rates.ank;
            if (bet.session === 'Open' && resultDoc.openDigit !== null) {
              isCorrect = (parseInt(bet.predictedValue) === resultDoc.openDigit);
            } else if (bet.session === 'Close' && resultDoc.closeDigit !== null) {
              isCorrect = (parseInt(bet.predictedValue) === resultDoc.closeDigit);
            }
            break;
          case 'JODI Prediction':
            multiplier = rates.jodi;
            if (resultDoc.openDigit !== null && resultDoc.closeDigit !== null) {
              isCorrect = (bet.predictedValue === resultDoc.jodi);
            }
            break;
          case 'PANEL SP':
            multiplier = rates.panelSP;
            if (bet.session === 'Open' && resultDoc.openPana) {
              isCorrect = (bet.predictedValue === resultDoc.openPana);
            } else if (bet.session === 'Close' && resultDoc.closePana) {
              isCorrect = (bet.predictedValue === resultDoc.closePana);
            }
            break;
          case 'PANEL DP':
            multiplier = rates.panelDP;
            if (bet.session === 'Open' && resultDoc.openPana) {
              isCorrect = (bet.predictedValue === resultDoc.openPana);
            } else if (bet.session === 'Close' && resultDoc.closePana) {
              isCorrect = (bet.predictedValue === resultDoc.closePana);
            }
            break;
          case 'PANEL TP':
            multiplier = rates.panelTP;
            if (bet.session === 'Open' && resultDoc.openPana) {
              isCorrect = (bet.predictedValue === resultDoc.openPana);
            } else if (bet.session === 'Close' && resultDoc.closePana) {
              isCorrect = (bet.predictedValue === resultDoc.closePana);
            }
            break;
          case 'HALF SANGAM':
            multiplier = rates.halfSangam;
            if (resultDoc.openPana && resultDoc.closeDigit !== null && resultDoc.openDigit !== null && resultDoc.closePana) {
              const parts = bet.predictedValue.split('-');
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
              const parts = bet.predictedValue.split('-');
              if (parts.length === 2) {
                isCorrect = (parts[0] === resultDoc.openPana && parts[1] === resultDoc.closePana);
              }
            }
            break;
        }

        if (isCorrect !== null) {
          bet.isCorrect = isCorrect;
          bet.pointsWon = isCorrect ? Math.floor(bet.amount * multiplier) : 0;
        }
      }
      f.totalPointsWon = f.bets.reduce((sum, b) => sum + (b.pointsWon || 0), 0);
      await f.save();
    }
  } catch (error) {
    console.error('Error calculating forward results:', error);
  }
};
