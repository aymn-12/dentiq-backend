const express = require('express');
const { AppDataSource } = require('../config/typeorm');
const { authenticate } = require('../middleware/auth');
const { asyncHandler } = require('../utils/asyncHandler');
const { AppError } = require('../utils/AppError');
const crypto = require('crypto');

const router = express.Router();

router.use(authenticate);

router.post('/', asyncHandler(async (req, res) => {
  const { name } = req.body;

  if (!name || !name.trim()) {
    throw new AppError('اسم القسم مطلوب', 400);
  }

  const catRepo = AppDataSource.getRepository('Category');
  const existing = await catRepo.findOneBy({ name: name.trim() });
  if (existing) {
    throw new AppError('يوجد قسم بنفس الاسم بالفعل', 409);
  }

  const category = catRepo.create({
    id: crypto.randomBytes(12).toString('hex'),
    name: name.trim(),
    isActive: true,
  });
  await catRepo.save(category);

  res.status(201).json({
    _id: category.id,
    id: category.id,
    name: category.name,
    isActive: category.isActive,
    createdAt: category.createdAt,
    updatedAt: category.updatedAt,
  });
}));

router.patch('/:id', asyncHandler(async (req, res) => {
  const catRepo = AppDataSource.getRepository('Category');
  const category = await catRepo.findOneBy({ id: req.params.id });
  if (!category) {
    throw new AppError('القسم غير موجود', 404);
  }

  const { name } = req.body;

  if (name !== undefined) {
    if (!name.trim()) {
      throw new AppError('اسم القسم لا يمكن أن يكون فارغاً', 400);
    }
    const duplicate = await catRepo.createQueryBuilder('category')
      .where('category.name = :name', { name: name.trim() })
      .andWhere('category.id != :id', { id: req.params.id })
      .getOne();

    if (duplicate) {
      throw new AppError('يوجد قسم بنفس الاسم بالفعل', 409);
    }
    category.name = name.trim();
  }

  category.updatedAt = new Date();
  await catRepo.save(category);

  res.json({
    _id: category.id,
    id: category.id,
    name: category.name,
    isActive: category.isActive,
    createdAt: category.createdAt,
    updatedAt: category.updatedAt,
  });
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  const catRepo = AppDataSource.getRepository('Category');
  const prodRepo = AppDataSource.getRepository('Product');

  const category = await catRepo.findOneBy({ id: req.params.id });
  if (!category) {
    throw new AppError('القسم غير موجود', 404);
  }

  const productsCount = await prodRepo.countBy({ categoryId: req.params.id });
  if (productsCount > 0) {
    throw new AppError(
      `لا يمكن حذف هذا القسم لأنه مرتبط بـ ${productsCount} منتج. قم بإزالة المنتجات من هذا القسم أولاً.`,
      409,
    );
  }

  await catRepo.remove(category);
  res.json({ success: true });
}));

module.exports = router;
