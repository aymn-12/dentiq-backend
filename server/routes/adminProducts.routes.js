const express = require('express');
const Product = require('../models/Product');
const { authenticate } = require('../middleware/auth');
const { upload, MAX_IMAGE_COUNT } = require('../middleware/upload');
const storage = require('../storage/storage.module');
const { asyncHandler } = require('../utils/asyncHandler');
const { AppError } = require('../utils/AppError');
const securityLogger = require('../utils/securityLogger');

const router = express.Router();

router.use(authenticate);

router.get('/', asyncHandler(async (req, res) => {
  const { page = 1, limit = 50 } = req.query;
  const pageNum = Math.max(1, parseInt(page) || 1);
  const limitNum = Math.min(200, Math.max(1, parseInt(limit) || 50));
  const skip = (pageNum - 1) * limitNum;

  const [products, total] = await Promise.all([
    Product.find({}).sort({ createdAt: -1 }).skip(skip).limit(limitNum).populate('categoryId', 'name').lean(),
    Product.countDocuments({}),
  ]);

  res.json({
    products: products.map(p => ({
      ...p,
      categoryId: p.categoryId ? p.categoryId._id.toString() : null,
      category: p.categoryId ? { _id: p.categoryId._id.toString(), name: p.categoryId.name } : null,
      profitMargin: p.sellingPrice > 0 ? ((p.sellingPrice - p.costPrice) / p.sellingPrice) * 100 : 0,
    })),
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  });
}));

router.get('/:id', asyncHandler(async (req, res) => {
  if (!req.params.id.match(/^[0-9a-fA-F]{24}$/)) {
    throw new AppError('معرف المنتج غير صالح', 400);
  }
  const product = await Product.findById(req.params.id).populate('categoryId', 'name').lean();
  if (!product) {
    throw new AppError('المنتج غير موجود', 404);
  }
  res.json({
    ...product,
    categoryId: product.categoryId ? product.categoryId._id.toString() : null,
    category: product.categoryId ? { _id: product.categoryId._id.toString(), name: product.categoryId.name } : null,
    profitMargin: product.sellingPrice > 0 ? ((product.sellingPrice - product.costPrice) / product.sellingPrice) * 100 : 0,
  });
}));

router.post('/', upload.array('images', MAX_IMAGE_COUNT), asyncHandler(async (req, res) => {
  const { name, description, sellingPrice, costPrice, categoryId, stock, isActive } = req.body;

  if (!name || sellingPrice === undefined) {
    throw new AppError('اسم المنتج وسعر البيع مطلوبان', 400);
  }

  const product = await Product.create({
    name: name.trim(),
    description: description || '',
    sellingPrice: Number(sellingPrice),
    costPrice: Number(costPrice) || 0,
    images: [],
    categoryId: categoryId || null,
    stock: Math.max(0, Number(stock) || 0),
    isActive: isActive !== undefined ? isActive : true,
  });

  if (req.files && req.files.length > 0) {
    const uploaded = [];
    for (const file of req.files) {
      try {
        const result = await storage.uploadProductImage(product._id.toString(), file.buffer, file.mimetype, file.originalname);
        uploaded.push(result);
      } catch (uploadErr) {
        securityLogger.error('Image upload failed', { error: uploadErr.message, productId: product._id.toString() });
      }
    }
    if (uploaded.length > 0) {
      product.images = uploaded;
      await product.save();
    }
  }

  res.status(201).json(product);
}));

router.patch('/:id', upload.array('images', MAX_IMAGE_COUNT), asyncHandler(async (req, res) => {
  if (!req.params.id.match(/^[0-9a-fA-F]{24}$/)) {
    throw new AppError('معرف المنتج غير صالح', 400);
  }

  const product = await Product.findById(req.params.id);
  if (!product) {
    throw new AppError('المنتج غير موجود', 404);
  }

  const allowed = ['name', 'description', 'sellingPrice', 'costPrice', 'categoryId', 'stock', 'isActive'];
  for (const key of allowed) {
    if (req.body[key] !== undefined) {
      product[key] = key === 'name' ? req.body[key].trim() : req.body[key];
    }
  }

  let existingImages = [];
  if (req.body.existingImages) {
    try {
      existingImages = JSON.parse(req.body.existingImages);
    } catch {
      throw new AppError('existingImages يجب أن تكون مصفوفة JSON', 400);
    }
  }

  const currentKeys = (product.images || []).map(i => i.key);
  const keepKeys = existingImages.map(i => i.key);
  const toDelete = currentKeys.filter(k => k && !keepKeys.includes(k));

  if (toDelete.length > 0) {
    try {
      await storage.deleteImages(toDelete);
    } catch (delErr) {
      securityLogger.error('Failed to delete old images from R2', { error: delErr.message, keys: toDelete });
    }
  }

  const newImages = [...existingImages];

  if (req.files && req.files.length > 0) {
    for (const file of req.files) {
      try {
        const result = await storage.uploadProductImage(req.params.id, file.buffer, file.mimetype, file.originalname);
        newImages.push(result);
      } catch (uploadErr) {
        securityLogger.error('Image upload failed during update', { error: uploadErr.message, productId: req.params.id });
      }
    }
  }

  product.images = newImages;
  product.updatedAt = new Date();
  await product.save();

  res.json(product);
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  if (!req.params.id.match(/^[0-9a-fA-F]{24}$/)) {
    throw new AppError('معرف المنتج غير صالح', 400);
  }

  const product = await Product.findById(req.params.id);
  if (!product) {
    throw new AppError('المنتج غير موجود', 404);
  }

  const imageKeys = (product.images || []).map(i => i.key).filter(Boolean);
  if (imageKeys.length > 0) {
    try {
      await storage.deleteImages(imageKeys);
    } catch (delErr) {
      securityLogger.error('Failed to delete product images from R2', { error: delErr.message, productId: req.params.id });
    }
  }

  await Product.findByIdAndDelete(req.params.id);
  res.json({ success: true });
}));

module.exports = router;
