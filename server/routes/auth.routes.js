const express = require('express');
const rateLimit = require('express-rate-limit');
const AdminUser = require('../models/AdminUser');
const { validate } = require('../middleware/validate');
const { loginSchema, refreshSchema } = require('../validations/auth.validation');
const {
  authenticate,
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
} = require('../middleware/auth');
const { asyncHandler } = require('../utils/asyncHandler');
const { AppError } = require('../utils/AppError');
const securityLogger = require('../utils/securityLogger');

const router = express.Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    securityLogger.warn('Login rate limit exceeded', { ip: req.ip });
    res.status(429).json({ error: 'محاولات تسجيل دخول كثيرة جداً، الرجاء الانتظار' });
  },
});

router.post('/login', loginLimiter, validate(loginSchema), asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const normalizedEmail = email.toLowerCase().trim();

  const admin = await AdminUser.findOne({ email: normalizedEmail });
  if (!admin) {
    securityLogger.warn('Login failed - invalid email', { ip: req.ip });
    throw new AppError('البريد الإلكتروني أو كلمة المرور غير صحيحة', 401);
  }

  if (admin.isLocked) {
    securityLogger.warn('Login failed - account locked', { email: normalizedEmail, ip: req.ip });
    throw new AppError(`الحساب مقفل. حاول بعد ${admin.remainingLockTime} ثانية`, 423);
  }

  const isValid = await admin.comparePassword(password);
  if (!isValid) {
    securityLogger.warn('Login failed - invalid password', { email: normalizedEmail, ip: req.ip });
    await admin.incrementLoginAttempts();
    throw new AppError('البريد الإلكتروني أو كلمة المرور غير صحيحة', 401);
  }

  await admin.resetLoginAttempts();

  const accessToken = generateAccessToken(admin);
  const refreshToken = generateRefreshToken(admin);

  admin.refreshToken = refreshToken;
  await admin.save();

  securityLogger.info('Admin login successful', { email: admin.email, role: admin.role });

  res.json({
    admin: admin.toJSON(),
    accessToken,
    refreshToken,
  });
}));

router.post('/refresh', validate(refreshSchema), asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;

  let decoded;
  try {
    decoded = verifyRefreshToken(refreshToken);
  } catch (err) {
    securityLogger.warn('Refresh failed - invalid token', { ip: req.ip });
    throw new AppError('رمز التحديث غير صالح أو منتهي الصلاحية', 401);
  }

  const admin = await AdminUser.findById(decoded.id);
  if (!admin || admin.refreshToken !== refreshToken) {
    securityLogger.warn('Refresh failed - token mismatch or user gone', { ip: req.ip });
    throw new AppError('رمز التحديث غير صالح', 401);
  }

  const newAccessToken = generateAccessToken(admin);
  const newRefreshToken = generateRefreshToken(admin);

  admin.refreshToken = newRefreshToken;
  await admin.save();

  res.json({
    accessToken: newAccessToken,
    refreshToken: newRefreshToken,
  });
}));

router.post('/logout', authenticate, asyncHandler(async (req, res) => {
  const admin = await AdminUser.findById(req.adminId);
  if (admin) {
    admin.refreshToken = null;
    await admin.save();
  }
  securityLogger.info('Admin logged out', { adminId: req.adminId });
  res.json({ success: true });
}));

router.get('/me', authenticate, asyncHandler(async (req, res) => {
  const admin = await AdminUser.findById(req.adminId);
  if (!admin) {
    throw new AppError('المستخدم غير موجود', 404);
  }
  res.json(admin.toJSON());
}));

module.exports = router;
