const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { connectDB, disconnectDB } = require('../config/db');
const Product = require('../models/Product');
const Category = require('../models/Category');

async function clean() {
  await Product.deleteMany({});
  await Category.deleteMany({});
}

test('list products with pagination', async () => {
  await connectDB();
  await clean();

  await Product.insertMany([
    { name: 'A', sellingPrice: 100, costPrice: 50, stock: 5 },
    { name: 'B', sellingPrice: 200, costPrice: 100, stock: 10 },
  ]);

  const products = await Product.find({ isActive: true }).sort({ createdAt: -1 }).skip(0).limit(20).lean();
  assert.equal(products.length, 2);

  await clean();
  await disconnectDB();
});

test('product detail', async () => {
  await connectDB();
  await clean();

  const product = await Product.create({ name: 'Detail Test', sellingPrice: 150, costPrice: 80, stock: 7 });
  const found = await Product.findById(product._id).lean();
  assert.equal(found.name, 'Detail Test');

  await clean();
  await disconnectDB();
});

test('search by name', async () => {
  await connectDB();
  await clean();

  await Product.create({ name: 'Dental Floss', sellingPrice: 50, costPrice: 20, stock: 5 });
  await Product.create({ name: 'Toothbrush', sellingPrice: 100, costPrice: 50, stock: 10 });

  const found = await Product.find({ isActive: true, name: { $regex: 'Floss', $options: 'i' } }).lean();
  assert.equal(found.length, 1);
  assert.equal(found[0].name, 'Dental Floss');

  await clean();
  await disconnectDB();
});

test('filter by category', async () => {
  await connectDB();
  await clean();

  const cat = await Category.create({ name: 'Test Cat' });
  await Product.create({ name: 'In Category', sellingPrice: 100, costPrice: 50, stock: 5, categoryId: cat._id });
  await Product.create({ name: 'No Category', sellingPrice: 200, costPrice: 100, stock: 3 });

  const results = await Product.find({ isActive: true, categoryId: cat._id }).lean();
  assert.equal(results.length, 1);
  assert.equal(results[0].name, 'In Category');

  await clean();
  await disconnectDB();
});

test('pagination', async () => {
  await connectDB();
  await clean();

  await Product.insertMany(
    Array.from({ length: 5 }, (_, i) => ({ name: `P${i + 1}`, sellingPrice: (i + 1) * 10, costPrice: (i + 1) * 5, stock: 1 }))
  );

  const page1 = await Product.find({ isActive: true }).sort({ createdAt: -1 }).skip(0).limit(2).lean();
  assert.equal(page1.length, 2);

  const page2 = await Product.find({ isActive: true }).sort({ createdAt: -1 }).skip(2).limit(2).lean();
  assert.equal(page2.length, 2);

  const total = await Product.countDocuments({ isActive: true });
  assert.equal(total, 5);

  await clean();
  await disconnectDB();
});

test('public API never exposes costPrice', () => {
  const product = new Product({
    name: 'Test',
    sellingPrice: 100,
    costPrice: 50,
    stock: 5,
  });

  const json = product.toJSON();
  assert.equal(json.price, 100);
  assert.equal(json.costPrice, undefined);
  assert.equal(json.sellingPrice, undefined);
});

test('profitMargin virtual works', () => {
  const product = new Product({
    name: 'Test',
    sellingPrice: 200,
    costPrice: 150,
    stock: 5,
  });

  assert.equal(product.profitMargin, 25);
});
