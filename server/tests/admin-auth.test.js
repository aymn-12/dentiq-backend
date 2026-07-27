const test = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { connectDB, disconnectDB } = require('../config/db');
const AdminUser = require('../models/AdminUser');
const { authenticate, requireRole, generateAccessToken, generateRefreshToken } = require('../middleware/auth');

async function clean() {
  await AdminUser.deleteMany({});
}

test('AdminUser model: hashPassword and comparePassword', async () => {
  await connectDB();
  await clean();

  const hash = await AdminUser.hashPassword('test123456');
  assert.ok(hash);
  assert.notEqual(hash, 'test123456');

  const admin = await AdminUser.create({
    email: 'test@example.com',
    passwordHash: hash,
    role: 'ADMIN',
  });

  const isMatch = await admin.comparePassword('test123456');
  assert.equal(isMatch, true);

  const isNotMatch = await admin.comparePassword('wrongpassword');
  assert.equal(isNotMatch, false);

  await clean();
  await disconnectDB();
});

test('AdminUser toJSON excludes passwordHash and refreshToken', async () => {
  await connectDB();
  await clean();

  const hash = await AdminUser.hashPassword('test123456');
  const admin = await AdminUser.create({
    email: 'test@example.com',
    passwordHash: hash,
    role: 'ADMIN',
    refreshToken: 'some-token',
  });

  const json = admin.toJSON();
  assert.equal(json.passwordHash, undefined);
  assert.equal(json.refreshToken, undefined);
  assert.equal(json.email, 'test@example.com');
  assert.equal(json.role, 'ADMIN');

  await clean();
  await disconnectDB();
});

test('generateAccessToken produces valid JWT', async () => {
  const admin = { _id: new mongoose.Types.ObjectId(), email: 'admin@test.com', role: 'SUPER_ADMIN' };
  const token = generateAccessToken(admin);

  const decoded = jwt.verify(token, process.env.JWT_SECRET || 'dev-jwt-secret-change-in-production');
  assert.equal(decoded.email, 'admin@test.com');
  assert.equal(decoded.role, 'SUPER_ADMIN');
});

test('generateRefreshToken produces valid JWT', async () => {
  const admin = { _id: new mongoose.Types.ObjectId(), email: 'admin@test.com' };
  const token = generateRefreshToken(admin);

  const decoded = jwt.verify(token, process.env.JWT_REFRESH_SECRET || 'dev-jwt-refresh-secret-change-in-production');
  assert.equal(decoded.email, 'admin@test.com');
});

test('authenticate middleware rejects missing token', () => {
  const req = { headers: {} };
  let statusCode, errorMsg;
  const res = {
    status(code) { statusCode = code; return this; },
    json(obj) { errorMsg = obj.error; },
  };
  authenticate(req, res);
  assert.equal(statusCode, 401);
  assert.ok(errorMsg);
});

test('authenticate middleware rejects invalid token', () => {
  const req = { headers: { authorization: 'Bearer invalid-token' } };
  let statusCode, errorMsg;
  const res = {
    status(code) { statusCode = code; return this; },
    json(obj) { errorMsg = obj.error; },
  };
  authenticate(req, res);
  assert.equal(statusCode, 401);
  assert.ok(errorMsg);
});

test('authenticate middleware accepts valid token', () => {
  const token = jwt.sign(
    { id: new mongoose.Types.ObjectId().toString(), email: 'admin@test.com', role: 'ADMIN' },
    process.env.JWT_SECRET || 'dev-jwt-secret-change-in-production',
    { expiresIn: '15m' }
  );

  const req = { headers: { authorization: `Bearer ${token}` } };
  let called = false;
  authenticate(req, {}, () => { called = true; });
  assert.equal(called, true);
  assert.ok(req.adminId);
  assert.equal(req.adminRole, 'ADMIN');
});

test('requireRole allows correct role', () => {
  const req = { adminRole: 'ADMIN' };
  let called = false;
  requireRole('ADMIN', 'SUPER_ADMIN')(req, {}, () => { called = true; });
  assert.equal(called, true);
});

test('requireRole blocks wrong role', () => {
  const req = { adminRole: 'ADMIN' };
  let statusCode, errorMsg;
  const res = {
    status(code) { statusCode = code; return this; },
    json(obj) { errorMsg = obj.error; },
  };
  requireRole('SUPER_ADMIN')(req, res);
  assert.equal(statusCode, 403);
  assert.ok(errorMsg);
});
