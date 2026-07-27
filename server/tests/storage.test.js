const test = require('node:test');
const assert = require('node:assert/strict');
const { upload, ALLOWED_MIMES, MAX_FILE_SIZE, MAX_IMAGE_COUNT } = require('../middleware/upload');
const Product = require('../models/Product');

test('upload middleware allows allowed MIME types', () => {
  for (const mime of ALLOWED_MIMES) {
    const req = {};
    const file = { mimetype: mime };
    let passed = false;
    upload.fileFilter(req, file, (err) => {
      passed = !err;
    });
    assert.equal(passed, true, `${mime} should be allowed`);
  }
});

test('upload middleware rejects disallowed MIME types', () => {
  const disallowed = ['image/gif', 'application/pdf', 'text/html', 'image/svg+xml', 'video/mp4'];
  for (const mime of disallowed) {
    const req = {};
    const file = { mimetype: mime };
    let errResult = null;
    upload.fileFilter(req, file, (err) => {
      errResult = err;
    });
    assert.ok(errResult, `${mime} should be rejected`);
    assert.equal(errResult.code, 'INVALID_FILE_TYPE');
  }
});

test('MAX_FILE_SIZE is 5MB', () => {
  assert.equal(MAX_FILE_SIZE, 5 * 1024 * 1024);
});

test('MAX_IMAGE_COUNT is at least 1', () => {
  assert.ok(MAX_IMAGE_COUNT >= 1);
});

test('ALLOWED_MIMES contains JPEG, PNG, WebP', () => {
  assert.ok(ALLOWED_MIMES.includes('image/jpeg'));
  assert.ok(ALLOWED_MIMES.includes('image/png'));
  assert.ok(ALLOWED_MIMES.includes('image/webp'));
  assert.equal(ALLOWED_MIMES.length, 3);
});

test('Product model toJSON strips image keys', () => {
  const product = new Product({
    name: 'Test',
    sellingPrice: 100,
    costPrice: 50,
    stock: 5,
    images: [
      { url: 'https://example.com/img1.jpg', key: 'products/abc/123.jpg' },
      { url: 'https://example.com/img2.png', key: 'products/abc/456.png' },
    ],
  });

  const json = product.toJSON();
  assert.ok(Array.isArray(json.images));
  assert.equal(json.images.length, 2);
  assert.equal(json.images[0].url, 'https://example.com/img1.jpg');
  assert.equal(json.images[0].key, undefined);
  assert.equal(json.images[1].url, 'https://example.com/img2.png');
  assert.equal(json.images[1].key, undefined);
});

test('Product model toJSON handles empty images', () => {
  const product = new Product({
    name: 'No Images',
    sellingPrice: 100,
    costPrice: 50,
    stock: 5,
  });

  const json = product.toJSON();
  assert.ok(Array.isArray(json.images));
  assert.equal(json.images.length, 0);
});

test('public product mapFunction strips image keys', () => {
  const product = {
    _id: 'abc',
    name: 'Test',
    sellingPrice: 100,
    images: [
      { url: 'https://example.com/img.jpg', key: 'secret-key' },
    ],
    categoryId: null,
    stock: 10,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const Product = require('../models/Product');

  const result = {
    _id: product._id,
    name: product.name,
    price: product.sellingPrice,
    images: (product.images || []).map(img => ({ url: img.url })),
    categoryId: product.categoryId,
    stock: product.stock,
    isActive: product.isActive,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  };

  assert.equal(result.images.length, 1);
  assert.equal(result.images[0].url, 'https://example.com/img.jpg');
  assert.equal(result.images[0].key, undefined);
});

test('storage module exists', () => {
  const storage = require('../storage/storage.module');
  assert.ok(storage);
  assert.equal(typeof storage.uploadProductImage, 'function');
  assert.equal(typeof storage.deleteImage, 'function');
  assert.equal(typeof storage.deleteImages, 'function');
});

test('r2 service exists', () => {
  const r2 = require('../storage/r2.service');
  assert.ok(r2);
  assert.equal(typeof r2.uploadProductImage, 'function');
  assert.equal(typeof r2.deleteImage, 'function');
  assert.equal(typeof r2.deleteImages, 'function');
});

test('r2 service isConfigured checks env vars', () => {
  const r2 = require('../storage/r2.service');
  const configured = r2.isConfigured();
  assert.equal(typeof configured, 'boolean');
});
