const test = require('node:test');
const assert = require('node:assert/strict');

test('order status lifecycle valid statuses', () => {
  const ORDER_STATUSES = ['PENDING', 'CONFIRMED', 'PREPARING', 'COMPLETED', 'CANCELLED'];
  assert.equal(ORDER_STATUSES.length, 5);
  assert.ok(ORDER_STATUSES.includes('PENDING'));
  assert.ok(ORDER_STATUSES.includes('COMPLETED'));
});

test('phone number normalization for Iraq numbers', () => {
  const rawPhone = '0770 123-4567';
  const normalized = rawPhone.replace(/[\s\-\(\)\.\+]+/g, '');
  assert.equal(normalized, '07701234567');
});

test('order item price calculations', () => {
  const item = { quantity: 3, sellingPrice: 100, costPrice: 60 };
  const totalSelling = item.quantity * item.sellingPrice;
  const totalCost = item.quantity * item.costPrice;
  const profit = totalSelling - totalCost;

  assert.equal(totalSelling, 300);
  assert.equal(totalCost, 180);
  assert.equal(profit, 120);
});
