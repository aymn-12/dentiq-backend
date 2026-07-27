const securityLogger = require('../utils/securityLogger');

const SENSITIVE_KEYWORDS = ['ssl', 'tls', 'mongodb', 'mongodb+srv', 'password', 'secret', 'key', 'token', 'authorization'];

function isSensitiveMessage(msg) {
  if (!msg || typeof msg !== 'string') return false;
  const lower = msg.toLowerCase();
  return SENSITIVE_KEYWORDS.some(keyword => lower.includes(keyword));
}

function sanitizeErrorMessage(msg) {
  if (!msg || typeof msg !== 'string') return 'حدث خطأ غير متوقع';
  return msg;
}

function errorHandler(err, req, res, next) {
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ success: false, errors: ['حجم الطلب كبير جداً'] });
  }

  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ error: 'حجم الملف يجب أن لا يتجاوز 5 ميغابايت' });
  }

  if (err.code === 'LIMIT_UNEXPECTED_FILE') {
    return res.status(400).json({ error: `عدد الصور يجب أن لا يتجاوز ${process.env.MAX_IMAGE_COUNT || 5}` });
  }

  if (err.code === 'INVALID_FILE_TYPE') {
    return res.status(400).json({ error: err.message });
  }

  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map(e => e.message);
    return res.status(400).json({ success: false, errors: messages });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({ error: 'معرف غير صالح' });
  }

  if (err.code === 11000) {
    return res.status(400).json({ error: 'بيانات مكررة' });
  }

  if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    return res.status(401).json({ error: 'رمز الدخول غير صالح أو منتهي الصلاحية' });
  }

  const statusCode = err.statusCode || 500;
  const isOperational = err.isOperational || false;
  const isDev = process.env.NODE_ENV === 'development';

  if (!isOperational || statusCode === 500) {
    const meta = {
      method: req.method,
      url: req.originalUrl,
      ip: req.ip,
    };
    if (isDev) {
      meta.stack = err.stack;
    }
    securityLogger.error(err.message, meta);
  }

  if (isDev) {
    const message = isSensitiveMessage(err.message) ? 'حدث خطأ غير متوقع' : err.message;
    return res.status(statusCode).json({
      error: sanitizeErrorMessage(message),
      ...(isDev ? { stack: err.stack } : {}),
    });
  }

  if (statusCode === 500) {
    return res.status(500).json({ error: 'حدث خطأ غير متوقع' });
  }

  res.status(statusCode).json({ error: err.message || 'حدث خطأ غير متوقع' });
}

module.exports = { errorHandler };
