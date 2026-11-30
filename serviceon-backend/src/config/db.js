const mongoose = require("mongoose");

// Shared MongoDB connection — called once in root index.js.
// All modules (auth, booking, payment...) reuse this single connection.
// One database: serviceon → separate collections per module.
const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI);
    console.log(`✅ MongoDB connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`❌ MongoDB connection failed: ${error.message}`);
    process.exit(1);
  }
};

module.exports = connectDB;
