const express = require('express');
const { AppDataSource } = require('../config/typeorm');
const { Like } = require('typeorm');
const { authenticate } = require('../middleware/auth');
const { upload, MAX_IMAGE_COUNT } = require('../middleware/upload');
const storage = require('../storage/storage.module');
const { asyncHandler } = require('../utils/asyncHandler');
const { AppError } = require('../utils/AppError');
const securityLogger = require('../utils/securityLogger');
const crypto = require('crypto');

const router = express.Router();

router.use(authenticate);

function mapAdminProduct(p) {
  const sellingPrice = parseFloat(p.sellingPrice) || 0;
  const costPrice = parseFloat(p.costPrice) || 0;
  const profitMargin = sellingPrice > 0 ? ((sellingPrice - costPrice) / sellingPrice) * 100 : 0;

  return {
    _id: p.id,
    id: p.id,
    name: p.name,
    description: p.description || '',
    sellingPrice,
    costPrice,
    stock: p.stock || 0,
    isActive: Boolean(p.isActive),
    categoryId: p.category ? p.category.id : p.categoryId,
    category: p.category ? { _id: p.category.id, id: p.category.id, name: p.category.name } : null,
    images: (p.images || []).map(img => ({ url: img.url, key: img.key })),
    profitMargin,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

router.get('/', asyncHandler(async (req, res) => {
  const { page = 1, limit = 50, search } = req.query;
  const pageNum = Math.max(1, parseInt(page) || 1);
  const limitNum = Math.min(200, Math.max(1, parseInt(limit) || 50));
  const skip = (pageNum - 1) * limitNum;

  const prodRepo = AppDataSource.getRepository('Product');
  
  const whereConditions = [];
  if (search && search.trim() !== '') {
    const likeSearch = Like(`%${search.trim()}%`);
    whereConditions.push(
      { name: likeSearch },
      { description: likeSearch }
    );
  }

  const [products, total] = await prodRepo.findAndCount({
    where: whereConditions.length > 0 ? whereConditions : undefined,
    relations: { category: true, images: true },
    order: { createdAt: 'DESC' },
    skip,
    take: limitNum,
  });

  res.json({
    products: products.map(mapAdminProduct),
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  });
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const prodRepo = AppDataSource.getRepository('Product');
  const product = await prodRepo.findOne({
    where: { id: req.params.id },
    relations: { category: true, images: true },
  });
  if (!product) {
    throw new AppError('المنتج غير موجود', 404);
  }
  res.json(mapAdminProduct(product));
}));

router.post('/', upload.array('images', MAX_IMAGE_COUNT), asyncHandler(async (req, res) => {
  const { name, description, sellingPrice, costPrice, categoryId, stock, isActive } = req.body;

  if (!name || sellingPrice === undefined) {
    throw new AppError('اسم المنتج وسعر البيع مطلوبان', 400);
  }

  const prodRepo = AppDataSource.getRepository('Product');
  const imgRepo = AppDataSource.getRepository('ProductImage');

  const productId = crypto.randomBytes(12).toString('hex');
  const product = prodRepo.create({
    id: productId,
    name: name.trim(),
    description: description || '',
    sellingPrice: Number(sellingPrice),
    costPrice: Number(costPrice) || 0,
    categoryId: categoryId || null,
    stock: Math.max(0, Number(stock) || 0),
    isActive: isActive !== undefined ? (isActive === 'true' || isActive === true) : true,
  });

  await prodRepo.save(product);

  const images = [];
  if (req.files && req.files.length > 0) {
    for (const file of req.files) {
      try {
        const result = await storage.uploadProductImage(productId, file.buffer, file.mimetype, file.originalname);
        const img = imgRepo.create({
          productId,
          url: result.url,
          key: result.key,
        });
        await imgRepo.save(img);
        images.push(img);
      } catch (uploadErr) {
        securityLogger.error('Image upload failed', { error: uploadErr.message, productId });
      }
    }
  }

  product.images = images;
  res.status(201).json(mapAdminProduct(product));
}));

router.patch('/:id', upload.array('images', MAX_IMAGE_COUNT), asyncHandler(async (req, res) => {
  const prodRepo = AppDataSource.getRepository('Product');
  const imgRepo = AppDataSource.getRepository('ProductImage');

  const product = await prodRepo.findOne({
    where: { id: req.params.id },
    relations: { category: true, images: true },
  });
  if (!product) {
    throw new AppError('المنتج غير موجود', 404);
  }

  const allowed = ['name', 'description', 'sellingPrice', 'costPrice', 'categoryId', 'stock', 'isActive'];
  for (const key of allowed) {
    if (req.body[key] !== undefined) {
      if (key === 'name') product.name = req.body[key].trim();
      else if (key === 'sellingPrice') product.sellingPrice = Number(req.body[key]);
      else if (key === 'costPrice') product.costPrice = Number(req.body[key]);
      else if (key === 'stock') product.stock = Math.max(0, Number(req.body[key]));
      else if (key === 'isActive') product.isActive = req.body[key] === 'true' || req.body[key] === true;
      else product[key] = req.body[key];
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

  const currentImages = product.images || [];
  const currentKeys = currentImages.map(i => i.key);
  const keepKeys = existingImages.map(i => i.key);
  const toDeleteKeys = currentKeys.filter(k => k && !keepKeys.includes(k));

  if (toDeleteKeys.length > 0) {
    try {
      await storage.deleteImages(toDeleteKeys);
    } catch (delErr) {
      securityLogger.error('Failed to delete old images from R2', { error: delErr.message, keys: toDeleteKeys });
    }
    for (const key of toDeleteKeys) {
      await imgRepo.delete({ productId: req.params.id, key });
    }
  }

  if (req.files && req.files.length > 0) {
    for (const file of req.files) {
      try {
        const result = await storage.uploadProductImage(req.params.id, file.buffer, file.mimetype, file.originalname);
        const newImg = imgRepo.create({
          productId: req.params.id,
          url: result.url,
          key: result.key,
        });
        await imgRepo.save(newImg);
      } catch (uploadErr) {
        securityLogger.error('Image upload failed during update', { error: uploadErr.message, productId: req.params.id });
      }
    }
  }

  product.updatedAt = new Date();
  await prodRepo.save(product);

  const updatedProduct = await prodRepo.findOne({
    where: { id: req.params.id },
    relations: { category: true, images: true },
  });

  res.json(mapAdminProduct(updatedProduct));
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  const prodRepo = AppDataSource.getRepository('Product');
  const imgRepo = AppDataSource.getRepository('ProductImage');

  const product = await prodRepo.findOne({
    where: { id: req.params.id },
    relations: { images: true },
  });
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

  await imgRepo.delete({ productId: req.params.id });
  await prodRepo.remove(product);
  res.json({ success: true });
}));

module.exports = router;
