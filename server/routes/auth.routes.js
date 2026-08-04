const express = require('express');
const rateLimit = require('express-rate-limit');
const bcrypt = require('bcryptjs');
const { AppDataSource, connectMySQL } = require('../config/typeorm');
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
const MAX_LOGIN_ATTEMPTS = 5;
const LOCK_TIME = 15 * 60 * 1000;

function formatAdmin(admin) {
  return {
    _id: admin.id,
    id: admin.id,
    name: admin.name || '',
    email: admin.email,
    role: admin.role,
    createdAt: admin.createdAt,
    updatedAt: admin.updatedAt,
  };
}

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
  const { email, password } = req.body || {};
  if (!email || !password) {
    throw new AppError('البريد الإلكتروني وكلمة المرور مطلوبان', 400);
  }
  const normalizedEmail = String(email).toLowerCase().trim();

  await connectMySQL();
  const adminRepo = AppDataSource.getRepository('AdminUser');
  const admin = await adminRepo.findOneBy({ email: normalizedEmail });

  if (!admin) {
    securityLogger.warn('Login failed - invalid email', { ip: req.ip });
    throw new AppError('البريد الإلكتروني أو كلمة المرور غير صحيحة', 401);
  }

  const isLocked = admin.lockUntil && new Date(admin.lockUntil) > new Date();
  if (isLocked) {
    const remainingSeconds = Math.ceil((new Date(admin.lockUntil) - new Date()) / 1000);
    securityLogger.warn('Login failed - account locked', { email: normalizedEmail, ip: req.ip });
    throw new AppError(`الحساب مقفل. حاول بعد ${remainingSeconds} ثانية`, 423);
  }

  const isValid = await bcrypt.compare(password, admin.passwordHash);
  if (!isValid) {
    securityLogger.warn('Login failed - invalid password', { email: normalizedEmail, ip: req.ip });
    admin.attempts = (admin.attempts || 0) + 1;
    if (admin.attempts >= MAX_LOGIN_ATTEMPTS) {
      admin.lockUntil = new Date(Date.now() + LOCK_TIME);
    }
    await adminRepo.save(admin);
    throw new AppError('البريد الإلكتروني أو كلمة المرور غير صحيحة', 401);
  }

  admin.attempts = 0;
  admin.lockUntil = null;

  const accessToken = generateAccessToken({ _id: admin.id, id: admin.id, role: admin.role, email: admin.email });
  const refreshToken = generateRefreshToken({ _id: admin.id, id: admin.id, role: admin.role, email: admin.email });

  admin.refreshToken = refreshToken;
  await adminRepo.save(admin);

  securityLogger.info('Admin login successful', { email: admin.email, role: admin.role });

  res.json({
    admin: formatAdmin(admin),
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

  const adminRepo = AppDataSource.getRepository('AdminUser');
  const adminId = decoded.id || decoded._id;
  const admin = await adminRepo.findOneBy({ id: adminId });

  if (!admin || admin.refreshToken !== refreshToken) {
    securityLogger.warn('Refresh failed - token mismatch or user gone', { ip: req.ip });
    throw new AppError('رمز التحديث غير صالح', 401);
  }

  const newAccessToken = generateAccessToken({ _id: admin.id, id: admin.id, role: admin.role, email: admin.email });
  const newRefreshToken = generateRefreshToken({ _id: admin.id, id: admin.id, role: admin.role, email: admin.email });

  admin.refreshToken = newRefreshToken;
  await adminRepo.save(admin);

  res.json({
    accessToken: newAccessToken,
    refreshToken: newRefreshToken,
  });
}));

router.post('/logout', authenticate, asyncHandler(async (req, res) => {
  const adminRepo = AppDataSource.getRepository('AdminUser');
  const admin = await adminRepo.findOneBy({ id: req.adminId });
  if (admin) {
    admin.refreshToken = null;
    await adminRepo.save(admin);
  }
  securityLogger.info('Admin logged out', { adminId: req.adminId });
  res.json({ success: true });
}));

router.get('/me', authenticate, asyncHandler(async (req, res) => {
  const adminRepo = AppDataSource.getRepository('AdminUser');
  const admin = await adminRepo.findOneBy({ id: req.adminId });
  if (!admin) {
    throw new AppError('المستخدم غير موجود', 404);
  }
  res.json(formatAdmin(admin));
}));

module.exports = router;
