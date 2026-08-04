const test = require('node:test');
const assert = require('node:assert/strict');

test('dashboard order status mapping', () => {
  const rawCounts = [
    { status: 'PENDING', count: '1' },
    { status: 'COMPLETED', count: '2' },
  ];

  const statusMap = {
    PENDING: 0, CONFIRMED: 0, PREPARING: 0, COMPLETED: 0, CANCELLED: 0,
  };

  for (const row of rawCounts) {
    if (statusMap[row.status] !== undefined) {
      statusMap[row.status] = parseInt(row.count) || 0;
    }
  }

  assert.equal(statusMap.PENDING, 1);
  assert.equal(statusMap.COMPLETED, 2);
  assert.equal(statusMap.CONFIRMED, 0);
});

test('sales analytics date formatting', () => {
  function formatDateKey(date, period) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    if (period === 'yearly') return `${y}`;
    if (period === 'monthly') return `${y}-${m}`;
    return `${y}-${m}-${d}`;
  }

  const d = new Date('2026-07-15T12:00:00Z');
  assert.equal(formatDateKey(d, 'daily'), '2026-07-15');
  assert.equal(formatDateKey(d, 'monthly'), '2026-07');
  assert.equal(formatDateKey(d, 'yearly'), '2026');
});
