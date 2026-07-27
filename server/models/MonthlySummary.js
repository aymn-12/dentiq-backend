const mongoose = require('mongoose');

const monthlySummarySchema = new mongoose.Schema({
  month: { type: Number, required: true, min: 1, max: 12 },
  year: { type: Number, required: true },
  totalOrders: { type: Number, default: 0 },
  pendingOrders: { type: Number, default: 0 },
  confirmedOrders: { type: Number, default: 0 },
  preparingOrders: { type: Number, default: 0 },
  completedOrders: { type: Number, default: 0 },
  cancelledOrders: { type: Number, default: 0 },
  totalSales: { type: Number, default: 0 },
  totalCosts: { type: Number, default: 0 },
  totalProfit: { type: Number, default: 0 },
  totalProducts: { type: Number, default: 0 },
  activeProducts: { type: Number, default: 0 },
  outOfStockProducts: { type: Number, default: 0 },
  archivedAt: { type: Date, default: Date.now },
});

monthlySummarySchema.index({ year: 1, month: 1 }, { unique: true });
monthlySummarySchema.index({ year: -1, month: -1 });

module.exports = mongoose.model('MonthlySummary', monthlySummarySchema);
