const express = require('express');
const { AppDataSource } = require('../config/typeorm');
const { asyncHandler } = require('../utils/asyncHandler');
const { AppError } = require('../utils/AppError');

const router = express.Router();

router.get('/', asyncHandler(async (req, res) => {
  const catRepo = AppDataSource.getRepository('Category');
  const categories = await catRepo.find({
    where: { isActive: true },
    order: { name: 'ASC' },
  });
  
  res.json(categories.map(c => ({
    _id: c.id,
    id: c.id,
    name: c.name,
    isActive: c.isActive,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  })));
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const catRepo = AppDataSource.getRepository('Category');
  const category = await catRepo.findOneBy({ id: req.params.id });
  if (!category) {
    throw new AppError('التصنيف غير موجود', 404);
  }
  res.json({
    _id: category.id,
    id: category.id,
    name: category.name,
    isActive: category.isActive,
    createdAt: category.createdAt,
    updatedAt: category.updatedAt,
  });
}));

module.exports = router;
