require('dotenv').config();
const mongoose = require('mongoose');

let isConnected = false;

async function connectDB() {
  if (isConnected) return;

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('MONGODB_URI is not set');
    console.error('Set MONGODB_URI in .env or environment');
    console.error('Example: MONGODB_URI=mongodb://localhost:27017/dentiq');
    throw new Error('MONGODB_URI is required');
  }

  await mongoose.connect(uri);
  isConnected = true;
  console.log('MongoDB connected');
}

async function disconnectDB() {
  await mongoose.disconnect();
  isConnected = false;
}

module.exports = { connectDB, disconnectDB };
