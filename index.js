const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

let cachedConnectionPromise = null;

// Database connection middleware for Serverless environment with cached connection promise
const connectDB = async (req, res, next) => {
  if (mongoose.connection.readyState === 1) {
    return next();
  }
  try {
    if (!cachedConnectionPromise) {
      cachedConnectionPromise = mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/matakaleague', {
        serverSelectionTimeoutMS: 5000,
        maxPoolSize: 10, // Optimized pool size for serverless environments
        minPoolSize: 1,
        connectTimeoutMS: 5000
      });
    }
    await cachedConnectionPromise;
    next();
  } catch (err) {
    cachedConnectionPromise = null; // reset on error to allow retry
    console.error('MongoDB connection error:', err);
    res.status(500).json({ message: 'Database connection failed', error: err.message });
  }
};
app.use(connectDB);

// Routes
const { router: adminRoutes } = require('./routes/adminRoutes');
const marketRoutes = require('./routes/marketRoutes');
const predictionRoutes = require('./routes/predictionRoutes');
const resultRoutes = require('./routes/resultRoutes');
const userRoutes = require('./routes/userRoutes');
const bettingRoutes = require('./routes/bettingRoutes');
const settingsRoutes = require('./routes/settingsRoutes');
const forwardRoutes = require('./routes/forwardRoutes');
const reportRoutes = require('./routes/reportRoutes');
const transactionRoutes = require('./routes/transactionRoutes');

app.use('/api/admin', adminRoutes);
app.use('/api/markets', marketRoutes);
app.use('/api/predictions', predictionRoutes);
app.use('/api/results', resultRoutes);
app.use('/api/users', userRoutes);
app.use('/api/betting', bettingRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/forwards', forwardRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/transactions', transactionRoutes);

// Basic Route
app.get('/', (req, res) => {
  res.send('Number Prediction League API is running');
});

// Database connection is managed via connectDB middleware on each request for Serverless compatibility

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
  });
}

module.exports = app;
