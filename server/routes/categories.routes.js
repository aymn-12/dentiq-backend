const express = require('express');
const Category = require('../models/Category');
const { asyncHandler } = require('../utils/asyncHandler');
const { AppError } = require('../utils/AppError');

const router = express.Router();

router.get('/', asyncHandler(async (req, res) => {
  const categories = await Category.find({ isActive: true }).sort({ name: 1 }).select('-image').lean();
  res.json(categories);
}));

router.get('/:id', asyncHandler(async (req, res) => {
  if (!req.params.id.match(/^[0-9a-fA-F]{24}$/)) {
    throw new AppError('معرف التصنيف غير صالح', 400);
  }
  const category = await Category.findById(req.params.id).select('-image').lean();
  if (!category) {
    throw new AppError('التصنيف غير موجود', 404);
  }
  res.json(category);
}));

module.exports = router;
