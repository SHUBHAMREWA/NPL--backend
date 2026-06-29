const BettingHistory = require('../models/BettingHistory');
const User = require('../models/User');
const Market = require('../models/Market');
const Forward = require('../models/Forward');

// Daily Collection Report — total bets collected per market for a date
exports.getDailyCollection = async (req, res) => {
  try {
    const { date } = req.query;
    if (!date) return res.status(400).json({ message: 'date is required' });

    const records = await BettingHistory.find({ date })
      .populate('user', 'userName mobileNumber')
      .populate('market', 'name category')
      .lean();

    // Group by market
    const marketMap = {};
    for (const record of records) {
      const mId = record.market?._id?.toString();
      const mName = record.market?.name || 'Unknown';
      if (!marketMap[mId]) {
        marketMap[mId] = {
          marketId: mId,
          marketName: mName,
          category: record.market?.category,
          totalCollected: 0,
          totalWon: 0,
          betCount: 0,
          records: []
        };
      }
      marketMap[mId].totalCollected += record.totalAmountPlayed;
      marketMap[mId].totalWon += record.totalPointsWon;
      marketMap[mId].betCount += record.bets.length;
      marketMap[mId].records.push(record);
    }

    const grouped = Object.values(marketMap);
    const grandTotal = grouped.reduce((s, g) => s + g.totalCollected, 0);
    const grandWon = grouped.reduce((s, g) => s + g.totalWon, 0);

    res.status(200).json({ date, grouped, grandTotal, grandWon, netPnL: grandTotal - grandWon });
  } catch (error) {
    res.status(500).json({ message: 'Error generating daily collection report', error: error.message });
  }
};

// Winning Report — all won bets for a date
exports.getWinningReport = async (req, res) => {
  try {
    const { date } = req.query;
    if (!date) return res.status(400).json({ message: 'date is required' });

    const records = await BettingHistory.find({ date, status: 'Calculated' })
      .populate('user', 'userName mobileNumber')
      .populate('market', 'name category')
      .lean();

    const winningEntries = [];
    for (const record of records) {
      for (const bet of record.bets) {
        if (bet.isCorrect === true) {
          winningEntries.push({
            user: record.user,
            market: record.market,
            date: record.date,
            predictionType: bet.predictionType,
            predictedValue: bet.predictedValue,
            session: bet.session,
            amountPlayed: bet.amount,
            pointsWon: bet.pointsWon
          });
        }
      }
    }

    const totalWon = winningEntries.reduce((s, e) => s + e.pointsWon, 0);
    res.status(200).json({ date, entries: winningEntries, totalWon });
  } catch (error) {
    res.status(500).json({ message: 'Error generating winning report', error: error.message });
  }
};

// P&L Report — collection vs winnings per date
exports.getPnLReport = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    const filter = {};
    if (startDate && endDate) {
      // We store date as string YYYY-MM-DD so use string comparison
      filter.date = { $gte: startDate, $lte: endDate };
    } else if (startDate) {
      filter.date = { $gte: startDate };
    }

    const records = await BettingHistory.find(filter).populate('market', 'name category').lean();

    // Group by date
    const dateMap = {};
    for (const record of records) {
      if (!dateMap[record.date]) {
        dateMap[record.date] = { date: record.date, totalCollection: 0, totalWon: 0 };
      }
      dateMap[record.date].totalCollection += record.totalAmountPlayed;
      dateMap[record.date].totalWon += record.totalPointsWon;
    }

    const rows = Object.values(dateMap)
      .map(r => ({ ...r, netPnL: r.totalCollection - r.totalWon }))
      .sort((a, b) => b.date.localeCompare(a.date));

    const grandCollection = rows.reduce((s, r) => s + r.totalCollection, 0);
    const grandWon = rows.reduce((s, r) => s + r.totalWon, 0);

    res.status(200).json({
      rows,
      grandCollection,
      grandWon,
      grandPnL: grandCollection - grandWon
    });
  } catch (error) {
    res.status(500).json({ message: 'Error generating P&L report', error: error.message });
  }
};

// Customer Ledger — all transactions for a user
exports.getCustomerLedger = async (req, res) => {
  try {
    const { userId } = req.query;
    if (!userId) return res.status(400).json({ message: 'userId is required' });

    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const records = await BettingHistory.find({ user: userId })
      .populate('market', 'name category')
      .sort({ date: -1, createdAt: -1 })
      .lean();

    const entries = records.map(r => ({
      date: r.date,
      market: r.market?.name,
      bets: r.bets.length,
      totalPlayed: r.totalAmountPlayed,
      totalWon: r.totalPointsWon,
      netPnL: r.totalPointsWon - r.totalAmountPlayed,
      status: r.status
    }));

    const totalPlayed = entries.reduce((s, e) => s + e.totalPlayed, 0);
    const totalWon = entries.reduce((s, e) => s + e.totalWon, 0);

    res.status(200).json({
      user: { id: user._id, name: user.userName, mobile: user.mobileNumber, currentPoints: user.totalPoints },
      entries,
      totalPlayed,
      totalWon,
      netPnL: totalWon - totalPlayed
    });
  } catch (error) {
    res.status(500).json({ message: 'Error generating customer ledger', error: error.message });
  }
};

// Settlement Report — per-user summary for a date
exports.getSettlementReport = async (req, res) => {
  try {
    const { date } = req.query;
    if (!date) return res.status(400).json({ message: 'date is required' });

    const records = await BettingHistory.find({ date })
      .populate('user', 'userName mobileNumber totalPoints')
      .populate('market', 'name')
      .lean();

    // Group by user
    const userMap = {};
    for (const record of records) {
      const uId = record.user?._id?.toString();
      if (!userMap[uId]) {
        userMap[uId] = {
          userId: uId,
          userName: record.user?.userName,
          mobileNumber: record.user?.mobileNumber,
          currentPoints: record.user?.totalPoints,
          totalPlayed: 0,
          totalWon: 0,
          betCount: 0
        };
      }
      userMap[uId].totalPlayed += record.totalAmountPlayed;
      userMap[uId].totalWon += record.totalPointsWon;
      userMap[uId].betCount += record.bets.length;
    }

    const rows = Object.values(userMap)
      .map(r => ({ ...r, netPnL: r.totalWon - r.totalPlayed }))
      .sort((a, b) => a.userName?.localeCompare(b.userName));

    res.status(200).json({ date, rows });
  } catch (error) {
    res.status(500).json({ message: 'Error generating settlement report', error: error.message });
  }
};
