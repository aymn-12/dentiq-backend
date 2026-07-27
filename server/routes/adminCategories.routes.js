const express = require('express');
const Category = require('../models/Category');
const Product = require('../models/Product');
const { authenticate } = require('../middleware/auth');
const { asyncHandler } = require('../utils/asyncHandler');
const { AppError } = require('../utils/AppError');

const router = express.Router();

router.use(authenticate);

router.post('/', asyncHandler(async (req, res) => {
  const { name } = req.body;

  if (!name || !name.trim()) {
    throw new AppError('اسم القسم مطلوب', 400);
  }

  const existing = await Category.findOne({ name: name.trim() });
  if (existing) {
    throw new AppError('يوجد قسم بنفس الاسم بالفعل', 409);
  }

  const category = await Category.create({
    name: name.trim(),
    isActive: true,
  });

  res.status(201).json(category);
}));

router.patch('/:id', asyncHandler(async (req, res) => {
  if (!req.params.id.match(/^[0-9a-fA-F]{24}$/)) {
    throw new AppError('معرف القسم غير صالح', 400);
  }

  const category = await Category.findById(req.params.id);
  if (!category) {
    throw new AppError('القسم غير موجود', 404);
  }

  const { name } = req.body;

  if (name !== undefined) {
    if (!name.trim()) {
      throw new AppError('اسم القسم لا يمكن أن يكون فارغاً', 400);
    }
    const duplicate = await Category.findOne({ name: name.trim(), _id: { $ne: req.params.id } });
    if (duplicate) {
      throw new AppError('يوجد قسم بنفس الاسم بالفعل', 409);
    }
    category.name = name.trim();
  }

  category.updatedAt = new Date();
  await category.save();

  res.json(category);
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  if (!req.params.id.match(/^[0-9a-fA-F]{24}$/)) {
    throw new AppError('معرف القسم غير صالح', 400);
  }

  const category = await Category.findById(req.params.id);
  if (!category) {
    throw new AppError('القسم غير موجود', 404);
  }

  const productsCount = await Product.countDocuments({ categoryId: req.params.id });
  if (productsCount > 0) {
    throw new AppError(
      `لا يمكن حذف هذا القسم لأنه مرتبط بـ ${productsCount} منتج. قم بإزالة المنتجات من هذا القسم أولاً.`,
      409,
    );
  }

  await Category.findByIdAndDelete(req.params.id);
  res.json({ success: true });
}));

module.exports = router;
