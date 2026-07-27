const cron = require('node-cron');
const Order = require('../models/Order');
const OrderItem = require('../models/OrderItem');
const Product = require('../models/Product');
const MonthlySummary = require('../models/MonthlySummary');

const TIMEZONE = 'Asia/Baghdad';

function getCurrentMonthBaghdad() {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIMEZONE,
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

async function aggregateMonth(year, month) {
  const { start, end } = getMonthBoundaries(year, month);

  const orderMatch = { createdAt: { $gte: start, $lt: end } };
  const completedMatch = { ...orderMatch, status: 'COMPLETED' };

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

  return {
    month,
    year,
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
  };
}

async function snapshotMonth(year, month) {
  const existing = await MonthlySummary.findOne({ year, month }).lean();
  if (existing) {
    console.log(`[MonthlySummary] Already exists for ${year}-${month}, skipping.`);
    return null;
  }

  const data = await aggregateMonth(year, month);
  const record = await MonthlySummary.create(data);
  console.log(`[MonthlySummary] Archived ${year}-${month}: ${record.totalOrders} orders, ${(record.totalSales).toLocaleString()} sales`);
  return record;
}

async function backfillAll() {
  const oldest = await Order.findOne({}, { createdAt: 1 }).sort({ createdAt: 1 }).lean();
  if (!oldest) {
    console.log('[MonthlySummary] No orders found, skipping backfill.');
    return;
  }

  const { year: curYear, month: curMonth } = getCurrentMonthBaghdad();
  const oldestBaghdad = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIMEZONE, year: 'numeric', month: '2-digit',
  }).format(new Date(oldest.createdAt));
  const [oldYear, oldMonth] = oldestBaghdad.split('-').map(Number);

  let count = 0;
  let y = oldYear, m = oldMonth;
  while (y < curYear || (y === curYear && m < curMonth)) {
    await snapshotMonth(y, m);
    count++;
    m++;
    if (m > 12) { m = 1; y++; }
  }

  console.log(`[MonthlySummary] Backfill complete. ${count} months archived.`);
}

async function snapshotLastMonth() {
  const { year, month } = getCurrentMonthBaghdad();
  let prevMonth = month - 1;
  let prevYear = year;
  if (prevMonth < 1) { prevMonth = 12; prevYear--; }
  return snapshotMonth(prevYear, prevMonth);
}

async function startMonthlySummaryJob() {
  const existingCount = await MonthlySummary.countDocuments();

  if (existingCount === 0) {
    console.log('[MonthlySummary] No archives found. Running backfill...');
    await backfillAll();
  }

  cron.schedule('0 1 * * *', async () => {
    console.log('[MonthlySummary] Daily check running...');
    try {
      await snapshotLastMonth();
    } catch (err) {
      console.error('[MonthlySummary] Job failed:', err);
    }
  }, {
    timezone: TIMEZONE,
  });

  console.log(`[MonthlySummary] Daily cron scheduled at 1:00 AM ${TIMEZONE}`);
}

module.exports = {
  startMonthlySummaryJob,
  snapshotMonth,
  backfillAll,
  aggregateMonth,
};
