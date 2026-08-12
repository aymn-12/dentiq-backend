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
    categoryName: p.category?.name || null,
    stock: p.stock || 0,
    isActive: Boolean(p.isActive),
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

// ─── FULLTEXT index bootstrap (runs once after DB connects) ─────────────────
// We create FULLTEXT indexes if they don't exist yet so the existing DB doesn't
// need a manual migration. MySQL silently skips if they already exist.
let fulltextReady = false;
async function ensureFulltextIndex() {
  if (fulltextReady) return;
  try {
    const runner = AppDataSource.createQueryRunner();
    await runner.connect();

    // Check if FULLTEXT index exists on products.name
    const [rows] = await runner.query(`
      SELECT COUNT(*) AS cnt
      FROM information_schema.STATISTICS
      WHERE table_schema = DATABASE()
        AND table_name   = 'products'
        AND index_name   = 'ft_products_name_desc'
    `);

    if (parseInt(rows.cnt) === 0) {
      await runner.query(`
        ALTER TABLE products
          ADD FULLTEXT INDEX ft_products_name_desc (name, description)
      `);
      console.log('[Search] FULLTEXT index created on products(name, description)');
    }

    await runner.release();
    fulltextReady = true;
  } catch (err) {
    // Non-fatal — fall back to LIKE search
    console.warn('[Search] Could not create FULLTEXT index:', err.message);
    fulltextReady = true; // prevent repeated attempts
  }
}

// ─── GET /products/suggestions — lightweight autocomplete ───────────────────
router.get('/suggestions', sanitize, asyncHandler(async (req, res) => {
  await ensureFulltextIndex();

  const { q = '' } = req.query;
  const term = q.replace(/[^\w\s\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\-]/gi, '').trim();

  if (!term || term.length < 2) {
    return res.json({ suggestions: [] });
  }

  const prodRepo = AppDataSource.getRepository('Product');

  let suggestions = [];

  // Try FULLTEXT first, fall back to LIKE
  if (fulltextReady) {
    try {
      suggestions = await prodRepo
        .createQueryBuilder('p')
        .leftJoin('p.images', 'img')
        .select([
          'p.id AS id',
          'p.name AS name',
          'p.sellingPrice AS sellingPrice',
          'p.stock AS stock',
          'MIN(img.url) AS thumbnail',
          `MATCH(p.name, p.description) AGAINST(:term IN BOOLEAN MODE) AS relevance`,
        ])
        .where('p.isActive = 1')
        .andWhere(`MATCH(p.name, p.description) AGAINST(:term IN BOOLEAN MODE)`, { term: `${term}*` })
        .groupBy('p.id')
        .orderBy('relevance', 'DESC')
        .limit(6)
        .getRawMany();
    } catch (_) {
      suggestions = [];
    }
  }

  // LIKE fallback
  if (suggestions.length === 0) {
    suggestions = await prodRepo
      .createQueryBuilder('p')
      .leftJoin('p.images', 'img')
      .select([
        'p.id AS id',
        'p.name AS name',
        'p.sellingPrice AS sellingPrice',
        'p.stock AS stock',
        'MIN(img.url) AS thumbnail',
      ])
      .where('p.isActive = 1')
      .andWhere('(p.name LIKE :like OR p.description LIKE :like)', { like: `%${term}%` })
      .groupBy('p.id')
      .limit(6)
      .getRawMany();
  }

  res.json({
    suggestions: suggestions.map(s => ({
      id: s.id,
      name: s.name,
      price: parseFloat(s.sellingPrice) || 0,
      stock: s.stock,
      thumbnail: s.thumbnail || null,
    })),
  });
}));

// ─── GET /products — main listing with smarter search ───────────────────────
router.get('/', sanitize, asyncHandler(async (req, res) => {
  await ensureFulltextIndex();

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
  const qb = prodRepo
    .createQueryBuilder('product')
    .leftJoinAndSelect('product.images', 'images')
    .leftJoin('product.category', 'category')
    .addSelect('category.name', 'categoryName')
    .where('product.isActive = :isActive', { isActive: true });

  if (search) {
    const sanitizedSearch = search
      .replace(/[^\w\s\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\-]/gi, '')
      .trim();

    if (sanitizedSearch.length > 0) {
      let usedFulltext = false;

      // Try FULLTEXT MATCH() AGAINST() — much faster & ranked by relevance
      if (fulltextReady) {
        try {
          // Test if FT index works (will throw if no index yet)
          await AppDataSource.query(
            `SELECT MATCH(name, description) AGAINST(? IN BOOLEAN MODE) FROM products LIMIT 1`,
            [`${sanitizedSearch}*`]
          );

          qb.andWhere(
            `MATCH(product.name, product.description) AGAINST(:ft IN BOOLEAN MODE)`,
            { ft: `${sanitizedSearch}*` }
          );
          // Also match category name via OR
          qb.orWhere(
            `(product.isActive = 1 AND category.name LIKE :catLike)`,
            { catLike: `%${sanitizedSearch}%` }
          );

          usedFulltext = true;
        } catch (_) {
          usedFulltext = false;
        }
      }

      if (!usedFulltext) {
        // LIKE fallback — includes category name search
        qb.andWhere(
          `(product.name LIKE :search OR product.description LIKE :search OR category.name LIKE :search)`,
          { search: `%${sanitizedSearch}%` }
        );
      }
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

  // When searching, rank by relevance (FULLTEXT) not by date
  if (!search) {
    const sortField = VALID_SORT_FIELDS.includes(sort)
      ? sort === 'price' ? 'product.sellingPrice' : `product.${sort}`
      : 'product.createdAt';
    const sortOrder = VALID_ORDERS.includes(order.toLowerCase()) ? order.toUpperCase() : 'DESC';
    qb.orderBy(sortField, sortOrder);
  }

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

// ─── GET /products/:id ───────────────────────────────────────────────────────
router.get('/:id', asyncHandler(async (req, res) => {
  const prodRepo = AppDataSource.getRepository('Product');
  const product = await prodRepo.findOne({
    where: { id: req.params.id },
    relations: { images: true, category: true },
  });

  if (!product || !product.isActive) {
    throw new AppError('المنتج غير موجود', 404);
  }
  res.json(mapProduct(product));
}));

module.exports = router;
