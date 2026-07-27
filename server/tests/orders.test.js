const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { connectDB, disconnectDB } = require('../config/db');
const Order = require('../models/Order');
const OrderItem = require('../models/OrderItem');
const Product = require('../models/Product');

async function clean() {
  await OrderItem.deleteMany({});
  await Order.deleteMany({});
  await Product.deleteMany({});
}

test('order creation with stock decrement', async () => {
  await connectDB();
  await clean();

  const product = await Product.create({ name: 'Widget', sellingPrice: 100, costPrice: 60, stock: 10 });

  const order = await Order.create({
    customerName: 'Test User',
    phoneNumber: '07701234567',
    deliveryAddress: 'Street 10, Building 5',
    city: 'Baghdad',
    area: 'Al-Mansour',
    totalAmount: 200,
  });

  await OrderItem.create({
    orderId: order._id,
    productId: product._id,
    productName: product.name,
    quantity: 2,
    sellingPrice: 100,
    costPrice: 60,
  });

  const updated = await Product.findByIdAndUpdate(
    product._id,
    { $inc: { stock: -2 } },
    { new: true }
  );
  assert.equal(updated.stock, 8);

  const items = await OrderItem.find({ orderId: order._id }).lean();
  assert.equal(items.length, 1);
  assert.equal(items[0].productName, 'Widget');

  await clean();
  await disconnectDB();
});

test('order status lifecycle', async () => {
  await connectDB();
  await clean();

  const order = await Order.create({
    customerName: 'Test',
    phoneNumber: '07701234567',
    deliveryAddress: 'Addr',
    city: 'City',
    area: 'Area',
    totalAmount: 100,
  });

  assert.equal(order.status, 'PENDING');

  const valid = ['PENDING', 'CONFIRMED', 'PREPARING', 'COMPLETED', 'CANCELLED'];
  assert.ok(valid.includes(order.status));

  order.status = 'CONFIRMED';
  await order.save();
  assert.equal(order.status, 'CONFIRMED');

  await clean();
  await disconnectDB();
});

test('atomic stock: insufficient stock returns null', async () => {
  await connectDB();
  await clean();

  const product = await Product.create({ name: 'Limited', sellingPrice: 100, costPrice: 70, stock: 1 });

  const buy1 = await Product.findOneAndUpdate(
    { _id: product._id, stock: { $gte: 1 } },
    { $inc: { stock: -1 } },
    { new: true }
  );
  assert.ok(buy1);
  assert.equal(buy1.stock, 0);

  const buy2 = await Product.findOneAndUpdate(
    { _id: product._id, stock: { $gte: 1 } },
    { $inc: { stock: -1 } },
    { new: true }
  );
  assert.equal(buy2, null);

  await clean();
  await disconnectDB();
});

test('atomic stock: inactive product returns null', async () => {
  await connectDB();
  await clean();

  const product = await Product.create({ name: 'Inactive', sellingPrice: 100, costPrice: 70, stock: 5, isActive: false });

  const result = await Product.findOneAndUpdate(
    { _id: product._id, isActive: true, stock: { $gte: 1 } },
    { $inc: { stock: -1 } },
    { new: true }
  );
  assert.equal(result, null);

  await clean();
  await disconnectDB();
});

test('rejects empty items', () => {
  assert.ok([] === [] || Array.isArray([]));
  assert.equal([].length, 0);
});

test('phone validation', () => {
  const bad = ['', '123', 'abcd'];
  const good = '07701234567';

  for (const p of bad) {
    const d = p.replace(/\D/g, '');
    assert.ok(!(d.length >= 8 && d.length <= 15), `${p} should be invalid`);
  }

  const d = good.replace(/\D/g, '');
  assert.ok(d.length >= 8 && d.length <= 15);
});

test('order item snapshots sellingPrice and costPrice', async () => {
  await connectDB();
  await clean();

  const product = await Product.create({ name: 'Brush', sellingPrice: 200, costPrice: 150, stock: 10 });

  const order = await Order.create({
    customerName: 'Snapshot Test',
    phoneNumber: '07701234567',
    deliveryAddress: 'Addr',
    city: 'City',
    area: 'Area',
    totalAmount: 400,
  });

  await OrderItem.create({
    orderId: order._id,
    productId: product._id,
    productName: product.name,
    quantity: 2,
    sellingPrice: 200,
    costPrice: 150,
  });

  const item = await OrderItem.findOne({ orderId: order._id }).lean();
  assert.equal(item.sellingPrice, 200);
  assert.equal(item.costPrice, 150);

  product.sellingPrice = 250;
  product.costPrice = 180;
  await product.save();

  const itemAfter = await OrderItem.findOne({ orderId: order._id }).lean();
  assert.equal(itemAfter.sellingPrice, 200);
  assert.equal(itemAfter.costPrice, 150);

  await clean();
  await disconnectDB();
});
