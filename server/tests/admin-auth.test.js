const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { authenticate, requireRole, generateAccessToken, generateRefreshToken } = require('../middleware/auth');

test('generateAccessToken produces valid JWT', async () => {
  const admin = { id: crypto.randomBytes(12).toString('hex'), email: 'admin@test.com', role: 'SUPER_ADMIN' };
  const token = generateAccessToken(admin);

  const decoded = jwt.verify(token, process.env.JWT_SECRET || 'dev-jwt-secret-change-in-production');
  assert.equal(decoded.email, 'admin@test.com');
  assert.equal(decoded.role, 'SUPER_ADMIN');
});

test('generateRefreshToken produces valid JWT', async () => {
  const admin = { id: crypto.randomBytes(12).toString('hex'), email: 'admin@test.com' };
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
  const testId = crypto.randomBytes(12).toString('hex');
  const token = jwt.sign(
    { id: testId, email: 'admin@test.com', role: 'ADMIN' },
    process.env.JWT_SECRET || 'dev-jwt-secret-change-in-production',
    { expiresIn: '15m' }
  );

  const req = { headers: { authorization: `Bearer ${token}` } };
  let called = false;
  authenticate(req, {}, () => { called = true; });
  assert.equal(called, true);
  assert.equal(req.adminId, testId);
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
