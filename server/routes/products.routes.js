const express = require('express');
const { AppDataSource } = require('../config/typeorm');
const { sanitize } = require('../middleware/sanitize');
const { asyncHandler } = require('../utils/asyncHandler');
const { AppError } = require('../utils/AppError');

const router = express.Router();

const VALID_SORT_FIELDS = ['price', 'name', 'createdAt'];
const VALID_ORDERS = ['asc', 'desc'];

function mapProduct(p) {
  const sellingPrice = parseFloat(p.sellingPrice) || 0;
  return {
    _id: p.id,
    id: p.id,
    name: p.name,
    description: p.description || '',
    price: sellingPrice,
    sellingPrice: sellingPrice,
    images: (p.images || []).map(img => ({ url: img.url, key: img.key })),
    categoryId: p.categoryId,
    stock: p.stock || 0,
    isActive: Boolean(p.isActive),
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

  const prodRepo = AppDataSource.getRepository('Product');
  const qb = prodRepo.createQueryBuilder('product')
    .leftJoinAndSelect('product.images', 'images')
    .where('product.isActive = :isActive', { isActive: true });

  if (search) {
    const sanitizedSearch = search.replace(/[^\w\s\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\-]/gi, '');
    if (sanitizedSearch.length > 0) {
      qb.andWhere('(product.name LIKE :search OR product.description LIKE :search)', {
        search: `%${sanitizedSearch}%`,
      });
    }
  }

  if (category) {
    qb.andWhere('product.categoryId = :category', { category });
  }

  if (minPrice) {
    qb.andWhere('product.sellingPrice >= :minPrice', { minPrice: parseFloat(minPrice) || 0 });
  }

  if (maxPrice) {
    qb.andWhere('product.sellingPrice <= :maxPrice', { maxPrice: parseFloat(maxPrice) || 0 });
  }

  if (inStock === 'true') {
    qb.andWhere('product.stock > 0');
  }

  const sortField = VALID_SORT_FIELDS.includes(sort)
    ? (sort === 'price' ? 'product.sellingPrice' : `product.${sort}`)
    : 'product.createdAt';
  const sortOrder = VALID_ORDERS.includes(order.toLowerCase()) ? order.toUpperCase() : 'DESC';

  qb.orderBy(sortField, sortOrder);

  const pageNum = Math.max(1, parseInt(page) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit) || 20));
  const skip = (pageNum - 1) * limitNum;

  qb.skip(skip).take(limitNum);

  const [products, total] = await qb.getManyAndCount();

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
  const prodRepo = AppDataSource.getRepository('Product');
  const product = await prodRepo.findOne({
    where: { id: req.params.id },
    relations: { images: true },
  });

  if (!product || !product.isActive) {
    throw new AppError('المنتج غير موجود', 404);
  }
  res.json(mapProduct(product));
}));

module.exports = router;
