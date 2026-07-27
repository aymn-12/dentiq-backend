const express = require('express');
const Product = require('../models/Product');
const { sanitize } = require('../middleware/sanitize');
const { asyncHandler } = require('../utils/asyncHandler');
const { AppError } = require('../utils/AppError');

const router = express.Router();

const VALID_SORT_FIELDS = ['price', 'name', 'createdAt'];
const VALID_ORDERS = ['asc', 'desc'];

function mapProduct(p) {
  return {
    _id: p._id,
    name: p.name,
    description: p.description,
    price: p.sellingPrice,
    images: (p.images || []).map(img => ({ url: img.url })),
    categoryId: p.categoryId,
    stock: p.stock,
    isActive: p.isActive,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

router.get('/', sanitize, asyncHandler(async (req, res) => {
  const {
    search,
    category,
    minPrice,
    maxPrice,
    inStock,
    sort = 'createdAt',
    order = 'desc',
    page = 1,
    limit = 20,
  } = req.query;

  const filter = { isActive: true };

  if (search) {
    const sanitizedSearch = search.replace(/[^\w\s\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\-]/gi, '');
    if (sanitizedSearch.length > 0) {
      filter.$or = [
        { name: { $regex: sanitizedSearch, $options: 'i' } },
        { description: { $regex: sanitizedSearch, $options: 'i' } },
      ];
    }
  }

  if (category) {
    filter.categoryId = category;
  }

  if (minPrice || maxPrice) {
    filter.sellingPrice = {};
    if (minPrice) filter.sellingPrice.$gte = parseFloat(minPrice) || 0;
    if (maxPrice) filter.sellingPrice.$lte = parseFloat(maxPrice) || Number.MAX_SAFE_INTEGER;
  }

  if (inStock === 'true') {
    filter.stock = { $gt: 0 };
  }

  const sortField = VALID_SORT_FIELDS.includes(sort) ? (sort === 'price' ? 'sellingPrice' : sort) : 'createdAt';
  const sortOrder = VALID_ORDERS.includes(order) ? order : 'desc';

  const pageNum = Math.max(1, parseInt(page) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit) || 20));
  const skip = (pageNum - 1) * limitNum;

  const [products, total] = await Promise.all([
    Product.find(filter)
      .sort({ [sortField]: sortOrder === 'desc' ? -1 : 1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    Product.countDocuments(filter),
  ]);

  res.json({
    products: products.map(mapProduct),
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      pages: Math.ceil(total / limitNum),
    },
  });
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id).lean();
  if (!product || !product.isActive) {
    throw new AppError('المنتج غير موجود', 404);
  }
  res.json(mapProduct(product));
}));

module.exports = router;
