const express = require('express');
const Order = require('../models/Order');
const OrderItem = require('../models/OrderItem');
const Product = require('../models/Product');
const { authenticate, requireRole } = require('../middleware/auth');
const { asyncHandler } = require('../utils/asyncHandler');

const router = express.Router();

router.use(authenticate);

function getCurrentMonthBaghdad() {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Baghdad',
    year: 'numeric',
    month: '2-digit',
  });
  const parts = formatter.format(now).split('-');
  return { year: parseInt(parts[0]), month: parseInt(parts[1]) };
}

function getMonthBoundaries(year, month) {
  const startStr = `${year}-${String(month).padStart(2, '0')}-01T00:00:00+03:00`;
  let ny = year, nm = month + 1;
  if (nm > 12) { ny++; nm = 1; }
  const endStr = `${ny}-${String(nm).padStart(2, '0')}-01T00:00:00+03:00`;
  return {
    start: new Date(startStr),
    end: new Date(endStr),
  };
}

router.get('/summary', asyncHandler(async (req, res) => {
  const { year, month } = getCurrentMonthBaghdad();
  const { start, end } = getMonthBoundaries(year, month);
  const orderMatch = { createdAt: { $gte: start, $lt: end } };

  const [orderAgg, productAgg, costAgg] = await Promise.all([
    Order.aggregate([
      { $match: orderMatch },
      {
        $group: {
          _id: null,
          totalOrders: { $sum: 1 },
          pendingOrders: { $sum: { $cond: [{ $eq: ['$status', 'PENDING'] }, 1, 0] } },
          confirmedOrders: { $sum: { $cond: [{ $eq: ['$status', 'CONFIRMED'] }, 1, 0] } },
          preparingOrders: { $sum: { $cond: [{ $eq: ['$status', 'PREPARING'] }, 1, 0] } },
          completedOrders: { $sum: { $cond: [{ $eq: ['$status', 'COMPLETED'] }, 1, 0] } },
          cancelledOrders: { $sum: { $cond: [{ $eq: ['$status', 'CANCELLED'] }, 1, 0] } },
          totalSales: { $sum: { $cond: [{ $eq: ['$status', 'COMPLETED'] }, '$totalAmount', 0] } },
        },
      },
    ]),
    Product.aggregate([
      {
        $group: {
          _id: null,
          totalProducts: { $sum: 1 },
          activeProducts: { $sum: { $cond: ['$isActive', 1, 0] } },
          outOfStockProducts: { $sum: { $cond: [{ $eq: ['$stock', 0] }, 1, 0] } },
        },
      },
    ]),
    OrderItem.aggregate([
      {
        $lookup: {
          from: 'orders',
          localField: 'orderId',
          foreignField: '_id',
          as: 'order',
        },
      },
      { $unwind: '$order' },
      { $match: { 'order.status': 'COMPLETED', 'order.createdAt': { $gte: start, $lt: end } } },
      {
        $group: {
          _id: null,
          totalCosts: { $sum: { $multiply: ['$quantity', '$costPrice'] } },
        },
      },
    ]),
  ]);

  const orderStats = orderAgg[0] || {
    totalOrders: 0, pendingOrders: 0, confirmedOrders: 0,
    preparingOrders: 0, completedOrders: 0, cancelledOrders: 0, totalSales: 0,
  };
  const prodStats = productAgg[0] || {
    totalProducts: 0, activeProducts: 0, outOfStockProducts: 0,
  };
  const totalCosts = costAgg[0]?.totalCosts || 0;

  res.json({
    totalOrders: orderStats.totalOrders,
    pendingOrders: orderStats.pendingOrders,
    confirmedOrders: orderStats.confirmedOrders,
    preparingOrders: orderStats.preparingOrders,
    completedOrders: orderStats.completedOrders,
    cancelledOrders: orderStats.cancelledOrders,
    totalSales: orderStats.totalSales,
    totalCosts,
    totalProfit: orderStats.totalSales - totalCosts,
    totalProducts: prodStats.totalProducts,
    activeProducts: prodStats.activeProducts,
    outOfStockProducts: prodStats.outOfStockProducts,
  });
}));

router.get('/orders-status', asyncHandler(async (req, res) => {
  const result = await Order.aggregate([
    { $group: { _id: '$status', count: { $sum: 1 } } },
  ]);

  const statusMap = {
    PENDING: 0, CONFIRMED: 0, PREPARING: 0, COMPLETED: 0, CANCELLED: 0,
  };
  for (const row of result) {
    if (statusMap[row._id] !== undefined) {
      statusMap[row._id] = row.count;
    }
  }

  res.json(statusMap);
}));

router.get('/sales', asyncHandler(async (req, res) => {
  const { period = 'daily', range = '30' } = req.query;

  const endDate = new Date();
  endDate.setHours(23, 59, 59, 999);
  const startDate = new Date(endDate);
  startDate.setDate(startDate.getDate() - Math.max(1, parseInt(range) || 30));
  startDate.setHours(0, 0, 0, 0);

  let groupId;

  switch (period) {
    case 'yearly':
      groupId = { year: { $year: '$createdAt' } };
      break;
    case 'monthly':
      groupId = { year: { $year: '$createdAt' }, month: { $month: '$createdAt' } };
      break;
    case 'weekly':
      groupId = { year: { $year: '$createdAt' }, week: { $isoWeek: '$createdAt' } };
      break;
    case 'daily':
    default:
      groupId = { year: { $year: '$createdAt' }, month: { $month: '$createdAt' }, day: { $dayOfMonth: '$createdAt' } };
      break;
  }

  const match = { status: 'COMPLETED', createdAt: { $gte: startDate, $lte: endDate } };
  const completedOrderIds = await Order.distinct('_id', match);

  const [salesByPeriod, costsByPeriod] = await Promise.all([
    Order.aggregate([{ $match: match }, { $group: { _id: groupId, sales: { $sum: '$totalAmount' } } }, { $sort: { _id: 1 } }]),
    OrderItem.aggregate([
      { $match: { orderId: { $in: completedOrderIds } } },
      { $group: { _id: groupId, costs: { $sum: { $multiply: ['$quantity', '$costPrice'] } } } },
      { $sort: { _id: 1 } },
    ]),
  ]);

  const costsMap = {};
  for (const row of costsByPeriod) costsMap[dateKey(row._id, period)] = row.costs;

  const dataMap = {};
  for (const row of salesByPeriod) {
    const key = dateKey(row._id, period);
    const costs = costsMap[key] || 0;
    dataMap[key] = { sales: row.sales, costs, profit: row.sales - costs };
  }

  const result = [];
  const cursor = new Date(startDate);
  while (cursor <= endDate) {
    const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(cursor.getDate()).padStart(2, '0')}`;
    const entry = dataMap[key] || { sales: 0, costs: 0, profit: 0 };
    result.push({ date: key, ...entry });
    cursor.setDate(cursor.getDate() + 1);
  }

  res.json(result);
}));

router.get('/products', requireRole('ADMIN', 'SUPER_ADMIN'), asyncHandler(async (req, res) => {
  const { range } = req.query;
  const matchConditions = { 'order.status': 'COMPLETED' };

  if (range) {
    const endDate = new Date();
    endDate.setHours(23, 59, 59, 999);
    const startDate = new Date(endDate);
    startDate.setDate(startDate.getDate() - Math.max(1, parseInt(range) || 30));
    startDate.setHours(0, 0, 0, 0);
    matchConditions['order.createdAt'] = { $gte: startDate, $lte: endDate };
  }

  const result = await OrderItem.aggregate([
    {
      $lookup: {
        from: 'orders',
        localField: 'orderId',
        foreignField: '_id',
        as: 'order',
      },
    },
    { $unwind: '$order' },
    { $match: matchConditions },
    {
      $group: {
        _id: '$productId',
        productName: { $first: '$productName' },
        quantitySold: { $sum: '$quantity' },
        revenue: { $sum: { $multiply: ['$quantity', '$sellingPrice'] } },
        totalCost: { $sum: { $multiply: ['$quantity', '$costPrice'] } },
      },
    },
    {
      $addFields: {
        profit: { $subtract: ['$revenue', '$totalCost'] },
      },
    },
    { $sort: { quantitySold: -1 } },
    { $limit: 20 },
  ]);

  const lowStock = await Product.find({ isActive: true, stock: { $gt: 0, $lte: 5 } })
    .sort({ stock: 1 })
    .limit(10)
    .lean();

  res.json({
    bestSelling: result.map(p => ({
      productName: p.productName,
      quantitySold: p.quantitySold,
      revenue: p.revenue,
      profit: p.profit,
    })),
    lowStock: lowStock.map(p => ({
      productId: p._id,
      productName: p.name,
      stock: p.stock,
    })),
  });
}));

function dateKey(id, period) {
  if (period === 'yearly') return `${id.year}`;
  if (period === 'monthly') return `${id.year}-${String(id.month).padStart(2, '0')}`;
  if (period === 'weekly') return `${id.year}-W${String(id.week).padStart(2, '0')}`;
  return `${id.year}-${String(id.month).padStart(2, '0')}-${String(id.day).padStart(2, '0')}`;
}

function formatDate(id, period) {
  if (period === 'yearly') return `${id.year}`;
  if (period === 'monthly') return `${id.year}-${String(id.month).padStart(2, '0')}`;
  if (period === 'weekly') return `${id.year}-W${String(id.week).padStart(2, '0')}`;
  return `${id.year}-${String(id.month).padStart(2, '0')}-${String(id.day).padStart(2, '0')}`;
}

module.exports = router;
