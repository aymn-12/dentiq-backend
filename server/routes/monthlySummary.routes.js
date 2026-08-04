const express = require('express');
const { AppDataSource } = require('../config/typeorm');
const { authenticate, requireRole } = require('../middleware/auth');
const { asyncHandler } = require('../utils/asyncHandler');

const router = express.Router();

router.use(authenticate);

router.get('/', requireRole('ADMIN', 'SUPER_ADMIN'), asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 12));

  const summaryRepo = AppDataSource.getRepository('MonthlySummary');
  const [data, total] = await summaryRepo.findAndCount({
    order: { year: 'DESC', month: 'DESC' },
    skip: (page - 1) * limit,
    take: limit,
  });

  const totalPages = Math.ceil(total / limit);

  res.json({
    data: data.map(item => ({
      _id: item.id,
      id: item.id,
      month: item.month,
      year: item.year,
      totalOrders: item.totalOrders,
      pendingOrders: item.pendingOrders,
      confirmedOrders: item.confirmedOrders,
      preparingOrders: item.preparingOrders,
      completedOrders: item.completedOrders,
      cancelledOrders: item.cancelledOrders,
      totalSales: parseFloat(item.totalSales) || 0,
      totalCosts: parseFloat(item.totalCosts) || 0,
      totalProfit: parseFloat(item.totalProfit) || 0,
      totalProducts: item.totalProducts,
      activeProducts: item.activeProducts,
      outOfStockProducts: item.outOfStockProducts,
      archivedAt: item.archivedAt,
    })),
    total,
    page,
    limit,
    totalPages,
  });
}));

module.exports = router;
