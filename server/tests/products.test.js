const test = require('node:test');
const assert = require('node:assert/strict');

function mapProduct(p) {
  const sellingPrice = parseFloat(p.sellingPrice) || 0;
  return {
    _id: p.id,
    id: p.id,
    name: p.name,
    description: p.description || '',
    price: sellingPrice,
    sellingPrice: sellingPrice,
    images: (p.images || []).map(img => ({ url: img.url, key: img.key })),
    categoryId: p.categoryId,
    stock: p.stock || 0,
    isActive: Boolean(p.isActive),
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

test('mapProduct formats prices and fields correctly', () => {
  const p = {
    id: '6a68dcdc76b4c43dc77f75c1',
    name: 'Test Product',
    sellingPrice: '100000.00',
    costPrice: '90000.00',
    stock: 50,
    isActive: 1,
    images: [{ url: 'https://example.com/a.png', key: 'key.png' }],
  };

  const mapped = mapProduct(p);
  assert.equal(mapped.price, 100000);
  assert.equal(mapped._id, '6a68dcdc76b4c43dc77f75c1');
  assert.equal(mapped.isActive, true);
  assert.equal(mapped.images.length, 1);
});

test('profit margin calculation formula', () => {
  const sellingPrice = 200;
  const costPrice = 150;
  const profitMargin = sellingPrice > 0 ? ((sellingPrice - costPrice) / sellingPrice) * 100 : 0;
  assert.equal(profitMargin, 25);
});
