const express = require('express');
const Order = require('../models/Order');
const OrderItem = require('../models/OrderItem');
const Product = require('../models/Product');
const { authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { createOrderSchema, updateOrderStatusSchema } = require('../validations/order.validation');
const { asyncHandler } = require('../utils/asyncHandler');
const { AppError } = require('../utils/AppError');
const securityLogger = require('../utils/securityLogger');

const { ORDER_STATUSES } = Order;

const publicRouter = express.Router();
const adminRouter = express.Router();

adminRouter.use(authenticate);

publicRouter.post('/', validate(createOrderSchema), asyncHandler(async (req, res) => {
  const { customerName, phoneNumber, deliveryAddress, city, area, notes, items } = req.body;

  let totalAmount = 0;
  const orderItemsData = [];

  for (const item of items) {
    const product = await Product.findOneAndUpdate(
      {
        _id: item.productId,
        isActive: true,
        stock: { $gte: item.quantity },
      },
      { $inc: { stock: -item.quantity } },
      { new: true }
    );

    if (!product) {
      const existing = await Product.findById(item.productId).lean();
      if (!existing || !existing.isActive) {
        securityLogger.warn('Order failed - product unavailable', { productId: item.productId });
        throw new AppError('أحد المنتجات غير متوفر', 400);
      }
      securityLogger.warn('Order failed - insufficient stock', {
        productId: item.productId,
        productName: existing.name,
        requested: item.quantity,
        available: existing.stock,
      });
      throw new AppError(`المنتج "${existing.name}" لا توجد كمية كافية (المتوفر: ${existing.stock})`, 400);
    }

    totalAmount += product.sellingPrice * item.quantity;

    orderItemsData.push({
      productId: product._id,
      productName: product.name,
      quantity: item.quantity,
      sellingPrice: product.sellingPrice,
      costPrice: product.costPrice || 0,
    });
  }

  const order = await Order.create({
    customerName,
    phoneNumber,
    deliveryAddress,
    city,
    area,
    notes: notes || '',
    status: 'PENDING',
    totalAmount,
  });

  const orderItems = orderItemsData.map(item => ({
    ...item,
    orderId: order._id,
  }));

  await OrderItem.insertMany(orderItems);

  const publicItems = orderItemsData.map(item => ({
    productId: item.productId,
    productName: item.productName,
    quantity: item.quantity,
    price: item.sellingPrice,
  }));

  securityLogger.info('Order created', { orderId: order._id });

  res.status(201).json({ order, items: publicItems });
}));

adminRouter.get('/', asyncHandler(async (req, res) => {
  const { status, page = 1, limit = 50 } = req.query;

  const sanitizedPage = String(page).replace(/[^\d]/g, '');
  const sanitizedLimit = String(limit).replace(/[^\d]/g, '');

  const filter = {};
  if (status && ORDER_STATUSES.includes(status)) {
    filter.status = status;
  }

  const pageNum = Math.max(1, parseInt(sanitizedPage) || 1);
  const limitNum = Math.min(200, Math.max(1, parseInt(sanitizedLimit) || 50));
  const skip = (pageNum - 1) * limitNum;

  const [orders, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limitNum).lean(),
    Order.countDocuments(filter),
  ]);

  const orderIds = orders.map(o => o._id);
  const itemCounts = orderIds.length > 0
    ? await OrderItem.aggregate([
        { $match: { orderId: { $in: orderIds } } },
        { $group: { _id: '$orderId', count: { $sum: 1 } } },
      ])
    : [];
  const countMap = {};
  for (const row of itemCounts) {
    countMap[row._id.toString()] = row.count;
  }

  const ordersWithCounts = orders.map(o => ({
    ...o,
    itemsCount: countMap[o._id.toString()] || 0,
  }));

  res.json({
    orders: ordersWithCounts,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      pages: Math.ceil(total / limitNum),
    },
  });
}));

adminRouter.get('/:id', asyncHandler(async (req, res) => {
  if (!req.params.id.match(/^[0-9a-fA-F]{24}$/)) {
    throw new AppError('معرف الطلب غير صالح', 400);
  }

  const order = await Order.findById(req.params.id).lean();
  if (!order) {
    throw new AppError('الطلب غير موجود', 404);
  }

  const items = await OrderItem.find({ orderId: req.params.id });
  res.json({ ...order, items });
}));

adminRouter.patch('/:id/status', validate(updateOrderStatusSchema), asyncHandler(async (req, res) => {
  if (!req.params.id.match(/^[0-9a-fA-F]{24}$/)) {
    throw new AppError('معرف الطلب غير صالح', 400);
  }

  const { status } = req.body;

  const order = await Order.findByIdAndUpdate(
    req.params.id,
    { status, updatedAt: new Date() },
    { new: true }
  ).lean();

  if (!order) {
    throw new AppError('الطلب غير موجود', 404);
  }

  res.json(order);
}));

adminRouter.delete('/:id', asyncHandler(async (req, res) => {
  if (!req.params.id.match(/^[0-9a-fA-F]{24}$/)) {
    throw new AppError('معرف الطلب غير صالح', 400);
  }

  const order = await Order.findByIdAndDelete(req.params.id);
  if (!order) {
    throw new AppError('الطلب غير موجود', 404);
  }

  await OrderItem.deleteMany({ orderId: req.params.id });
  res.json({ success: true });
}));

module.exports = { publicRouter, adminRouter };
