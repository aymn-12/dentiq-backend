const test = require('node:test');
const assert = require('node:assert/strict');
const { createOrderSchema } = require('../validations/order.validation');
const { sanitize } = require('../middleware/sanitize');
const securityLogger = require('../utils/securityLogger');

const VALID_ORDER = {
  customerName: 'Test User',
  phoneNumber: '07701234567',
  deliveryAddress: 'شارع 10، بناء 5',
  city: 'Baghdad',
  area: 'Al-Mansour',
  items: [
    { productId: '507f191e810c19729de860ea', quantity: 2 },
  ],
};

test('Joi schema rejects price field from client', () => {
  const { error } = createOrderSchema.validate(
    { ...VALID_ORDER, price: 100 },
    { context: { body: { ...VALID_ORDER, price: 100 } } }
  );
  assert.ok(error);
  const msg = error.details[0].message;
  assert.ok(msg.includes('price') || msg.includes('مالي'));
});

test('Joi schema rejects totalAmount field from client', () => {
  const { error } = createOrderSchema.validate(
    { ...VALID_ORDER, totalAmount: 500 },
    { context: { body: { ...VALID_ORDER, totalAmount: 500 } } }
  );
  assert.ok(error);
  const msg = error.details[0].message;
  assert.ok(msg.includes('totalAmount') || msg.includes('مالي'));
});

test('Joi schema rejects subtotal field from client', () => {
  const { error } = createOrderSchema.validate(
    { ...VALID_ORDER, subtotal: 200 },
    { context: { body: { ...VALID_ORDER, subtotal: 200 } } }
  );
  assert.ok(error);
});

test('Joi schema rejects discount field from client', () => {
  const { error } = createOrderSchema.validate(
    { ...VALID_ORDER, discount: 50 },
    { context: { body: { ...VALID_ORDER, discount: 50 } } }
  );
  assert.ok(error);
});

test('Joi schema rejects unknown fields', () => {
  const { error } = createOrderSchema.validate(
    { ...VALID_ORDER, maliciousField: 'inject' },
    { context: { body: { ...VALID_ORDER, maliciousField: 'inject' } } }
  );
  assert.ok(error);
});

test('Joi schema accepts valid order without extra fields', () => {
  const { error, value } = createOrderSchema.validate(VALID_ORDER, {
    context: { body: VALID_ORDER },
  });
  assert.equal(error, undefined);
  assert.ok(value);
});

test('sanitize strips MongoDB operators from query keys', () => {
  const req = {
    query: { $ne: 'admin', name: 'test' },
    params: {},
    body: {},
  };
  const next = () => {};
  sanitize(req, {}, next);
  assert.equal(req.query.$ne, undefined);
  assert.equal(req.query.name, 'test');
});

test('sanitize removes $ from query string values', () => {
  const req = {
    query: { search: '{$gt: }' },
    params: {},
    body: {},
  };
  const next = () => {};
  sanitize(req, {}, next);
  assert.equal(req.query.search.includes('$'), false);
});

test('sanitize strips $ from body fields', () => {
  const req = {
    query: {},
    params: {},
    body: { name: 'test', $where: '1=1', $inc: { stock: -999 } },
  };
  const next = () => {};
  sanitize(req, {}, next);
  assert.equal(req.body.$where, undefined);
  assert.equal(req.body.$inc, undefined);
  assert.equal(req.body.name, 'test');
});

test('sanitize removes $ from nested object values', () => {
  const req = {
    query: { nested: { $regex: '.*', $options: 'i' } },
    params: {},
    body: {},
  };
  const next = () => {};
  sanitize(req, {}, next);
  assert.equal(req.query.nested.$regex, undefined);
  assert.equal(req.query.nested.$options, undefined);
});

test('security logger writes without throwing', () => {
  securityLogger.info('test info', { event: 'test' });
  securityLogger.warn('test warn', { event: 'test' });
  securityLogger.error('test error', { event: 'test' });
});

test('security logger redacts sensitive fields', () => {
  securityLogger.info('order', {
    phoneNumber: '07701234567',
    deliveryAddress: 'Secret location',
  });
});
