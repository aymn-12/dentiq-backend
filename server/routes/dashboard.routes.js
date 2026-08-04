const express = require('express');
const { AppDataSource } = require('../config/typeorm');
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

  const orderRepo = AppDataSource.getRepository('Order');
  const prodRepo = AppDataSource.getRepository('Product');

  const orders = await orderRepo.createQueryBuilder('o')
    .where('o.createdAt >= :start AND o.createdAt < :end', { start, end })
    .getMany();

  let totalOrders = orders.length;
  let pendingOrders = 0;
  let confirmedOrders = 0;
  let preparingOrders = 0;
  let completedOrders = 0;
  let cancelledOrders = 0;
  let totalSales = 0;

  for (const o of orders) {
    if (o.status === 'PENDING') pendingOrders++;
    else if (o.status === 'CONFIRMED') confirmedOrders++;
    else if (o.status === 'PREPARING') preparingOrders++;
    else if (o.status === 'COMPLETED') {
      completedOrders++;
      totalSales += parseFloat(o.totalAmount) || 0;
    } else if (o.status === 'CANCELLED') cancelledOrders++;
  }

  const products = await prodRepo.find();
  let totalProducts = products.length;
  let activeProducts = 0;
  let outOfStockProducts = 0;

  for (const p of products) {
    if (p.isActive) activeProducts++;
    if ((p.stock || 0) === 0) outOfStockProducts++;
  }

  const itemRepo = AppDataSource.getRepository('OrderItem');
  const completedOrderItems = await itemRepo.createQueryBuilder('item')
    .innerJoin('orders', 'o', 'item.orderId = o.id')
    .where('o.status = :status AND o.createdAt >= :start AND o.createdAt < :end', { status: 'COMPLETED', start, end })
    .getMany();

  let totalCosts = 0;
  for (const item of completedOrderItems) {
    totalCosts += (item.quantity || 0) * (parseFloat(item.costPrice) || 0);
  }

  res.json({
    totalOrders,
    pendingOrders,
    confirmedOrders,
    preparingOrders,
    completedOrders,
    cancelledOrders,
    totalSales,
    totalCosts,
    totalProfit: totalSales - totalCosts,
    totalProducts,
    activeProducts,
    outOfStockProducts,
  });
}));

router.get('/orders-status', asyncHandler(async (req, res) => {
  const orderRepo = AppDataSource.getRepository('Order');
  const rawCounts = await orderRepo.createQueryBuilder('o')
    .select('o.status', 'status')
    .addSelect('COUNT(*)', 'count')
    .groupBy('o.status')
    .getRawMany();

  const statusMap = {
    PENDING: 0, CONFIRMED: 0, PREPARING: 0, COMPLETED: 0, CANCELLED: 0,
  };

  for (const row of rawCounts) {
    if (statusMap[row.status] !== undefined) {
      statusMap[row.status] = parseInt(row.count) || 0;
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

  const orderRepo = AppDataSource.getRepository('Order');
  const itemRepo = AppDataSource.getRepository('OrderItem');

  const completedOrders = await orderRepo.createQueryBuilder('o')
    .where('o.status = :status AND o.createdAt >= :startDate AND o.createdAt <= :endDate', {
      status: 'COMPLETED',
      startDate,
      endDate,
    })
    .getMany();

  const salesByDate = {};
  for (const o of completedOrders) {
    const key = formatDateKey(new Date(o.createdAt), period);
    salesByDate[key] = (salesByDate[key] || 0) + (parseFloat(o.totalAmount) || 0);
  }

  const completedOrderIds = completedOrders.map(o => o.id);
  const costsByDate = {};

  if (completedOrderIds.length > 0) {
    const items = await itemRepo.createQueryBuilder('item')
      .where('item.orderId IN (:...ids)', { ids: completedOrderIds })
      .getMany();

    const orderMap = {};
    for (const o of completedOrders) orderMap[o.id] = new Date(o.createdAt);

    for (const item of items) {
      const orderDate = orderMap[item.orderId];
      if (orderDate) {
        const key = formatDateKey(orderDate, period);
        const itemCost = (item.quantity || 0) * (parseFloat(item.costPrice) || 0);
        costsByDate[key] = (costsByDate[key] || 0) + itemCost;
      }
    }
  }

  const result = [];
  const cursor = new Date(startDate);
  while (cursor <= endDate) {
    const key = formatDateKey(cursor, 'daily');
    const sales = salesByDate[key] || 0;
    const costs = costsByDate[key] || 0;
    result.push({ date: key, sales, costs, profit: sales - costs });
    cursor.setDate(cursor.getDate() + 1);
  }

  res.json(result);
}));

router.get('/products', requireRole('ADMIN', 'SUPER_ADMIN'), asyncHandler(async (req, res) => {
  const { range } = req.query;
  const itemRepo = AppDataSource.getRepository('OrderItem');
  const prodRepo = AppDataSource.getRepository('Product');

  const qb = itemRepo.createQueryBuilder('item')
    .innerJoin('orders', 'o', 'item.orderId = o.id')
    .where('o.status = :status', { status: 'COMPLETED' });

  if (range) {
    const endDate = new Date();
    endDate.setHours(23, 59, 59, 999);
    const startDate = new Date(endDate);
    startDate.setDate(startDate.getDate() - Math.max(1, parseInt(range) || 30));
    startDate.setHours(0, 0, 0, 0);
    qb.andWhere('o.createdAt >= :startDate AND o.createdAt <= :endDate', { startDate, endDate });
  }

  const items = await qb.getMany();
  const productAgg = {};

  for (const item of items) {
    const key = item.productName;
    if (!productAgg[key]) {
      productAgg[key] = { productName: item.productName, quantitySold: 0, revenue: 0, totalCost: 0 };
    }
    const q = item.quantity || 0;
    const sPrice = parseFloat(item.sellingPrice) || 0;
    const cPrice = parseFloat(item.costPrice) || 0;

    productAgg[key].quantitySold += q;
    productAgg[key].revenue += q * sPrice;
    productAgg[key].totalCost += q * cPrice;
  }

  const bestSelling = Object.values(productAgg)
    .map(p => ({ ...p, profit: p.revenue - p.totalCost }))
    .sort((a, b) => b.quantitySold - a.quantitySold)
    .slice(0, 20);

  const lowStockProducts = await prodRepo.createQueryBuilder('p')
    .where('p.isActive = true AND p.stock > 0 AND p.stock <= 5')
    .orderBy('p.stock', 'ASC')
    .take(10)
    .getMany();

  res.json({
    bestSelling,
    lowStock: lowStockProducts.map(p => ({
      productId: p.id,
      productName: p.name,
      stock: p.stock,
    })),
  });
}));

function formatDateKey(date, period) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  if (period === 'yearly') return `${y}`;
  if (period === 'monthly') return `${y}-${m}`;
  return `${y}-${m}-${d}`;
}

module.exports = router;
