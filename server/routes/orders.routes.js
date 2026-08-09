const express = require('express');
const { AppDataSource } = require('../config/typeorm');
const { authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { createOrderSchema, updateOrderStatusSchema } = require('../validations/order.validation');
const { asyncHandler } = require('../utils/asyncHandler');
const { AppError } = require('../utils/AppError');
const securityLogger = require('../utils/securityLogger');
const crypto = require('crypto');

const ORDER_STATUSES = ['PENDING', 'CONFIRMED', 'PREPARING', 'COMPLETED', 'CANCELLED'];

const publicRouter = express.Router();
const adminRouter = express.Router();

adminRouter.use(authenticate);

function mapOrder(order, items = []) {
  const totalAmount = parseFloat(order.totalAmount) || 0;
  return {
    _id: order.id,
    id: order.id,
    customerName: order.customerName,
    phoneNumber: order.phoneNumber,
    deliveryAddress: order.deliveryAddress,
    city: order.city,
    area: order.area,
    notes: order.notes || '',
    status: order.status,
    totalAmount,
    items: items.map(item => ({
      _id: item.id,
      id: item.id,
      productId: item.productId,
      productName: item.productName,
      quantity: item.quantity,
      price: parseFloat(item.sellingPrice) || 0,
      sellingPrice: parseFloat(item.sellingPrice) || 0,
      costPrice: parseFloat(item.costPrice) || 0,
    })),
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}

publicRouter.post('/', validate(createOrderSchema), asyncHandler(async (req, res) => {
  const { customerName, phoneNumber, deliveryAddress, city, area, notes, items } = req.body;

  let totalAmount = 0;
  const orderItemsData = [];

  const prodRepo = AppDataSource.getRepository('Product');
  const orderRepo = AppDataSource.getRepository('Order');
  const itemRepo = AppDataSource.getRepository('OrderItem');

  for (const item of items) {
    const product = await prodRepo.findOne({ where: { id: item.productId } });

    if (!product || !product.isActive) {
      securityLogger.warn('Order failed - product unavailable', { productId: item.productId });
      throw new AppError('أحد المنتجات غير متوفر', 400);
    }

    if (product.stock < item.quantity) {
      securityLogger.warn('Order failed - insufficient stock', {
        productId: item.productId,
        productName: product.name,
        requested: item.quantity,
        available: product.stock,
      });
      throw new AppError(`المنتج "${product.name}" لا توجد كمية كافية (المتوفر: ${product.stock})`, 400);
    }

    product.stock -= item.quantity;
    await prodRepo.save(product);

    const sPrice = parseFloat(product.sellingPrice) || 0;
    const cPrice = parseFloat(product.costPrice) || 0;
    totalAmount += sPrice * item.quantity;

    orderItemsData.push({
      id: crypto.randomBytes(12).toString('hex'),
      productId: product.id,
      productName: product.name,
      quantity: item.quantity,
      sellingPrice: sPrice,
      costPrice: cPrice,
    });
  }

  const orderId = crypto.randomBytes(12).toString('hex');
  const order = orderRepo.create({
    id: orderId,
    customerName,
    phoneNumber,
    deliveryAddress,
    city,
    area,
    notes: notes || '',
    status: 'PENDING',
    totalAmount,
  });

  await orderRepo.save(order);

  for (const item of orderItemsData) {
    const orderItem = itemRepo.create({
      id: item.id,
      orderId: order.id,
      productId: item.productId,
      productName: item.productName,
      quantity: item.quantity,
      sellingPrice: item.sellingPrice,
      costPrice: item.costPrice,
    });
    await itemRepo.save(orderItem);
  }

  const publicItems = orderItemsData.map(item => ({
    productId: item.productId,
    productName: item.productName,
    quantity: item.quantity,
    price: item.sellingPrice,
  }));

  securityLogger.info('Order created', { orderId: order.id });

  const { sendOrderNotificationEmail } = require('../services/brevo.service');
  sendOrderNotificationEmail(order, publicItems).catch(err => {
    securityLogger.error('Async order email notification error', { error: err.message, orderId: order.id });
  });

  res.status(201).json({
    order: {
      _id: order.id,
      id: order.id,
      customerName: order.customerName,
      phoneNumber: order.phoneNumber,
      deliveryAddress: order.deliveryAddress,
      city: order.city,
      area: order.area,
      notes: order.notes,
      status: order.status,
      totalAmount,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    },
    items: publicItems,
  });
}));

adminRouter.get('/', asyncHandler(async (req, res) => {
  const { status, page = 1, limit = 50, search } = req.query;

  const pageNum = Math.max(1, parseInt(page) || 1);
  const limitNum = Math.min(200, Math.max(1, parseInt(limit) || 50));
  const skip = (pageNum - 1) * limitNum;

  const orderRepo = AppDataSource.getRepository('Order');
  const qb = orderRepo.createQueryBuilder('order');

  if (status && ORDER_STATUSES.includes(status)) {
    qb.andWhere('order.status = :status', { status });
  }

  if (search && search.trim() !== '') {
    const searchTerm = `%${search.trim()}%`;
    qb.andWhere(
      '(order.id LIKE :search OR order.customerName LIKE :search OR order.phoneNumber LIKE :search)',
      { search: searchTerm }
    );
  }

  qb.orderBy('order.createdAt', 'DESC').skip(skip).take(limitNum);

  const [orders, total] = await qb.getManyAndCount();

  const itemRepo = AppDataSource.getRepository('OrderItem');
  const ordersWithCounts = [];

  for (const o of orders) {
    const itemsCount = await itemRepo.countBy({ orderId: o.id });
    ordersWithCounts.push({
      _id: o.id,
      id: o.id,
      customerName: o.customerName,
      phoneNumber: o.phoneNumber,
      deliveryAddress: o.deliveryAddress,
      city: o.city,
      area: o.area,
      notes: o.notes,
      status: o.status,
      totalAmount: parseFloat(o.totalAmount) || 0,
      itemsCount,
      createdAt: o.createdAt,
      updatedAt: o.updatedAt,
    });
  }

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
  const orderRepo = AppDataSource.getRepository('Order');
  const itemRepo = AppDataSource.getRepository('OrderItem');

  const order = await orderRepo.findOneBy({ id: req.params.id });
  if (!order) {
    throw new AppError('الطلب غير موجود', 404);
  }

  const items = await itemRepo.findBy({ orderId: req.params.id });
  res.json(mapOrder(order, items));
}));

adminRouter.patch('/:id/status', validate(updateOrderStatusSchema), asyncHandler(async (req, res) => {
  const { status } = req.body;
  const orderRepo = AppDataSource.getRepository('Order');

  const order = await orderRepo.findOneBy({ id: req.params.id });
  if (!order) {
    throw new AppError('الطلب غير موجود', 404);
  }

  order.status = status;
  order.updatedAt = new Date();
  await orderRepo.save(order);

  res.json({
    _id: order.id,
    id: order.id,
    customerName: order.customerName,
    phoneNumber: order.phoneNumber,
    deliveryAddress: order.deliveryAddress,
    city: order.city,
    area: order.area,
    notes: order.notes,
    status: order.status,
    totalAmount: parseFloat(order.totalAmount) || 0,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  });
}));

adminRouter.delete('/:id', asyncHandler(async (req, res) => {
  const orderRepo = AppDataSource.getRepository('Order');
  const itemRepo = AppDataSource.getRepository('OrderItem');

  const order = await orderRepo.findOneBy({ id: req.params.id });
  if (!order) {
    throw new AppError('الطلب غير موجود', 404);
  }

  await itemRepo.delete({ orderId: req.params.id });
  await orderRepo.remove(order);
  res.json({ success: true });
}));

module.exports = { publicRouter, adminRouter };
