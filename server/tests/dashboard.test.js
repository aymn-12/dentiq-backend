const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { connectDB, disconnectDB } = require('../config/db');
const Order = require('../models/Order');
const OrderItem = require('../models/OrderItem');
const Product = require('../models/Product');
const AdminUser = require('../models/AdminUser');

async function clean() {
  await OrderItem.deleteMany({});
  await Order.deleteMany({});
  await Product.deleteMany({});
  await AdminUser.deleteMany({});
}

test('dashboard summary aggregations', async () => {
  await connectDB();
  await clean();

  const product = await Product.create({ name: 'Widget', sellingPrice: 100, costPrice: 60, stock: 10 });
  const product2 = await Product.create({ name: 'Gadget', sellingPrice: 200, costPrice: 140, stock: 0, isActive: false });

  const order1 = await Order.create({ customerName: 'A', phoneNumber: '07701234567', deliveryAddress: 'Addr1', city: 'City', area: 'Area', totalAmount: 300, status: 'COMPLETED' });
  const order2 = await Order.create({ customerName: 'B', phoneNumber: '07701234568', deliveryAddress: 'Addr2', city: 'City', area: 'Area', totalAmount: 500, status: 'COMPLETED' });
  const order3 = await Order.create({ customerName: 'C', phoneNumber: '07701234569', deliveryAddress: 'Addr3', city: 'City', area: 'Area', totalAmount: 100, status: 'PENDING' });

  const orderIds = [order1, order2, order3];

  await OrderItem.create({ orderId: order1._id, productId: product._id, productName: 'Widget', quantity: 2, sellingPrice: 100, costPrice: 60 });
  await OrderItem.create({ orderId: order2._id, productId: product._id, productName: 'Widget', quantity: 1, sellingPrice: 100, costPrice: 60 });
  await OrderItem.create({ orderId: order3._id, productId: product2._id, productName: 'Gadget', quantity: 1, sellingPrice: 200, costPrice: 140 });

  const OrderAgg = await Order.aggregate([
    { $group: {
      _id: null,
      totalOrders: { $sum: 1 },
      pendingOrders: { $sum: { $cond: [{ $eq: ['$status', 'PENDING'] }, 1, 0] } },
      completedOrders: { $sum: { $cond: [{ $eq: ['$status', 'COMPLETED'] }, 1, 0] } },
      totalSales: { $sum: { $cond: [{ $eq: ['$status', 'COMPLETED'] }, '$totalAmount', 0] } },
    }},
  ]);

  assert.equal(OrderAgg[0].totalOrders, 3);
  assert.equal(OrderAgg[0].pendingOrders, 1);
  assert.equal(OrderAgg[0].completedOrders, 2);
  assert.equal(OrderAgg[0].totalSales, 800);

  const ProductAgg = await Product.aggregate([
    { $group: {
      _id: null,
      totalProducts: { $sum: 1 },
      activeProducts: { $sum: { $cond: ['$isActive', 1, 0] } },
      outOfStockProducts: { $sum: { $cond: [{ $eq: ['$stock', 0] }, 1, 0] } },
    }},
  ]);

  assert.equal(ProductAgg[0].totalProducts, 2);
  assert.equal(ProductAgg[0].activeProducts, 1);
  assert.equal(ProductAgg[0].outOfStockProducts, 1);

  const CostAgg = await OrderItem.aggregate([
    { $lookup: { from: 'orders', localField: 'orderId', foreignField: '_id', as: 'order' } },
    { $unwind: '$order' },
    { $match: { 'order.status': 'COMPLETED' } },
    { $group: { _id: null, totalCosts: { $sum: { $multiply: ['$quantity', '$costPrice'] } } } },
  ]);

  assert.equal(CostAgg[0].totalCosts, 180);

  await clean();
  await disconnectDB();
});

test('orders-status aggregation', async () => {
  await connectDB();
  await clean();

  await Order.create({ customerName: 'A', phoneNumber: '07701234567', deliveryAddress: 'Addr', city: 'City', area: 'Area', totalAmount: 100, status: 'PENDING' });
  await Order.create({ customerName: 'B', phoneNumber: '07701234568', deliveryAddress: 'Addr', city: 'City', area: 'Area', totalAmount: 200, status: 'COMPLETED' });
  await Order.create({ customerName: 'C', phoneNumber: '07701234569', deliveryAddress: 'Addr', city: 'City', area: 'Area', totalAmount: 300, status: 'COMPLETED' });

  const result = await Order.aggregate([
    { $group: { _id: '$status', count: { $sum: 1 } } },
  ]);

  const statusMap = {};
  for (const row of result) {
    statusMap[row._id] = row.count;
  }
  assert.equal(statusMap.PENDING, 1);
  assert.equal(statusMap.COMPLETED, 2);

  await clean();
  await disconnectDB();
});

test('product performance aggregation', async () => {
  await connectDB();
  await clean();

  const p1 = await Product.create({ name: 'Brush', sellingPrice: 100, costPrice: 50, stock: 10 });
  const p2 = await Product.create({ name: 'Paste', sellingPrice: 200, costPrice: 120, stock: 10 });

  const order = await Order.create({ customerName: 'A', phoneNumber: '07701234567', deliveryAddress: 'Addr', city: 'City', area: 'Area', totalAmount: 700, status: 'COMPLETED' });

  await OrderItem.create({ orderId: order._id, productId: p1._id, productName: 'Brush', quantity: 3, sellingPrice: 100, costPrice: 50 });
  await OrderItem.create({ orderId: order._id, productId: p2._id, productName: 'Paste', quantity: 2, sellingPrice: 200, costPrice: 120 });

  const result = await OrderItem.aggregate([
    { $lookup: { from: 'orders', localField: 'orderId', foreignField: '_id', as: 'order' } },
    { $unwind: '$order' },
    { $match: { 'order.status': 'COMPLETED' } },
    { $group: {
      _id: '$productId',
      productName: { $first: '$productName' },
      quantitySold: { $sum: '$quantity' },
      revenue: { $sum: { $multiply: ['$quantity', '$sellingPrice'] } },
      totalCost: { $sum: { $multiply: ['$quantity', '$costPrice'] } },
    }},
    { $addFields: { profit: { $subtract: ['$revenue', '$totalCost'] } } },
    { $sort: { quantitySold: -1 } },
  ]);

  assert.equal(result.length, 2);
  assert.equal(result[0].productName, 'Brush');
  assert.equal(result[0].quantitySold, 3);
  assert.equal(result[0].revenue, 300);
  assert.equal(result[0].profit, 150);

  await clean();
  await disconnectDB();
});

test('sales analytics aggregation', async () => {
  await connectDB();
  await clean();

  const product = await Product.create({ name: 'Widget', sellingPrice: 100, costPrice: 60, stock: 10 });

  const order = await Order.create({
    customerName: 'A',
    phoneNumber: '07701234567',
    deliveryAddress: 'Addr',
    city: 'City',
    area: 'Area',
    totalAmount: 500,
    status: 'COMPLETED',
    createdAt: new Date('2026-07-15'),
  });

  await OrderItem.create({
    orderId: order._id,
    productId: product._id,
    productName: 'Widget',
    quantity: 5,
    sellingPrice: 100,
    costPrice: 60,
  });

  const completedIds = await Order.distinct('_id', { status: 'COMPLETED' });

  const salesAgg = await Order.aggregate([
    { $match: { status: 'COMPLETED' } },
    { $group: {
      _id: { year: { $year: '$createdAt' }, month: { $month: '$createdAt' }, day: { $dayOfMonth: '$createdAt' } },
      sales: { $sum: '$totalAmount' },
    }},
  ]);

  assert.equal(salesAgg.length, 1);
  assert.equal(salesAgg[0].sales, 500);

  const costAgg = await OrderItem.aggregate([
    { $match: { orderId: { $in: completedIds } } },
    { $group: {
      _id: { year: { $year: '$createdAt' }, month: { $month: '$createdAt' }, day: { $dayOfMonth: '$createdAt' } },
      costs: { $sum: { $multiply: ['$quantity', '$costPrice'] } },
    }},
  ]);

  assert.equal(costAgg.length, 1);
  assert.equal(costAgg[0].costs, 300);

  await clean();
  await disconnectDB();
});
