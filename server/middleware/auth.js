const jwt = require('jsonwebtoken');
const securityLogger = require('../utils/securityLogger');

const JWT_SECRET = process.env.JWT_SECRET || 'dev-jwt-secret-change-in-production';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'dev-jwt-refresh-secret-change-in-production';

const ACCESS_TOKEN_EXPIRY = '15m';
const REFRESH_TOKEN_EXPIRY = '7d';

function generateAccessToken(admin) {
  const id = (admin.id || admin._id || '').toString();
  return jwt.sign(
    { id, email: admin.email, role: admin.role },
    JWT_SECRET,
    { expiresIn: ACCESS_TOKEN_EXPIRY }
  );
}

function generateRefreshToken(admin) {
  const id = (admin.id || admin._id || '').toString();
  return jwt.sign(
    { id, email: admin.email },
    JWT_REFRESH_SECRET,
    { expiresIn: REFRESH_TOKEN_EXPIRY }
  );
}

function verifyAccessToken(token) {
  return jwt.verify(token, JWT_SECRET);
}

function verifyRefreshToken(token) {
  return jwt.verify(token, JWT_REFRESH_SECRET);
}

function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'مطلوب توثيق الدخول' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = verifyAccessToken(token);
    req.adminId = decoded.id;
    req.adminRole = decoded.role;
    next();
  } catch (err) {
    securityLogger.warn('Invalid access token', { ip: req.ip });
    return res.status(401).json({ error: 'رمز الدخول غير صالح أو منتهي الصلاحية' });
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.adminRole || !roles.includes(req.adminRole)) {
      securityLogger.warn('Insufficient role', { ip: req.ip, role: req.adminRole, required: roles });
      return res.status(403).json({ error: 'ليس لديك صلاحية للوصول إلى هذا المورد' });
    }
    next();
  };
}

module.exports = {
  authenticate,
  requireRole,
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
};
