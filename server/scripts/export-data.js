require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { connectDB, disconnectDB } = require('../config/db');
const mongoose = require('mongoose');

// Import all models to ensure schemas are registered
const AdminUser = require('../models/AdminUser');
const Category = require('../models/Category');
const Product = require('../models/Product');
const Order = require('../models/Order');
const OrderItem = require('../models/OrderItem');
const MonthlySummary = require('../models/MonthlySummary');

async function exportData() {
  try {
    console.log('Connecting to MongoDB...');
    await connectDB();
    console.log('Connected successfully.');

    const exportDir = path.join(__dirname, '../../exports');
    if (!fs.existsSync(exportDir)) {
      fs.mkdirSync(exportDir, { recursive: true });
    }

    const db = mongoose.connection.db;
    const collections = await db.listCollections().toArray();

    const allData = {};

    for (const colInfo of collections) {
      const collectionName = colInfo.name;
      console.log(`Exporting collection: ${collectionName}...`);

      const collection = db.collection(collectionName);
      const docs = await collection.find({}).toArray();

      // Write individual collection JSON file
      const filePath = path.join(exportDir, `${collectionName}.json`);
      fs.writeFileSync(filePath, JSON.stringify(docs, null, 2), 'utf-8');
      console.log(`Saved ${docs.length} documents to ${filePath}`);

      allData[collectionName] = docs;
    }

    // Write consolidated JSON file
    const consolidatedPath = path.join(exportDir, 'all_data_export.json');
    fs.writeFileSync(consolidatedPath, JSON.stringify(allData, null, 2), 'utf-8');
    console.log(`\nAll collections successfully exported to folder: ${exportDir}`);
    console.log(`Consolidated file created at: ${consolidatedPath}`);

  } catch (error) {
    console.error('Error during data export:', error);
  } finally {
    await disconnectDB();
    console.log('Disconnected from MongoDB.');
    process.exit(0);
  }
}

exportData();
