const express = require('express');
const MonthlySummary = require('../models/MonthlySummary');
const { authenticate, requireRole } = require('../middleware/auth');
const { asyncHandler } = require('../utils/asyncHandler');

const router = express.Router();

router.use(authenticate);

router.get('/', requireRole('ADMIN', 'SUPER_ADMIN'), asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 12));

  const total = await MonthlySummary.countDocuments();
  const totalPages = Math.ceil(total / limit);

  const data = await MonthlySummary.find()
    .sort({ year: -1, month: -1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .lean();

  res.json({
    data,
    total,
    page,
    limit,
    totalPages,
  });
}));

module.exports = router;
