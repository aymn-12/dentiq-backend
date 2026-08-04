const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

test('entities: all required TypeORM entity files exist', () => {
  const entitiesDir = path.join(__dirname, '..', 'entities');
  const files = fs.readdirSync(entitiesDir).filter(f => f.endsWith('.js'));
  assert.deepEqual(files.sort(), ['AdminUser.js', 'Category.js', 'MonthlySummary.js', 'Order.js', 'OrderItem.js', 'Product.js', 'ProductImage.js']);
});

test('routes: all required route files exist', () => {
  const routesDir = path.join(__dirname, '..', 'routes');
  const files = fs.readdirSync(routesDir).filter(f => f.endsWith('.js'));
  const expected = ['adminCategories.routes.js', 'adminProducts.routes.js', 'auth.routes.js', 'categories.routes.js', 'dashboard.routes.js', 'monthlySummary.routes.js', 'orders.routes.js', 'products.routes.js'];
  assert.deepEqual(files.sort(), expected.sort());
});

test('middleware files exist', () => {
  const middlewareDir = path.join(__dirname, '..', 'middleware');
  const files = fs.readdirSync(middlewareDir).filter(f => f.endsWith('.js'));
  assert.ok(files.includes('auth.js'));
  assert.ok(files.includes('validate.js'));
  assert.ok(files.includes('sanitize.js'));
  assert.ok(files.includes('errorHandler.js'));
  assert.ok(files.includes('notFound.js'));
  assert.ok(files.includes('upload.js'));
});

test('utility files exist', () => {
  const utilsDir = path.join(__dirname, '..', 'utils');
  const files = fs.readdirSync(utilsDir).filter(f => f.endsWith('.js'));
  assert.ok(files.includes('AppError.js'));
  assert.ok(files.includes('asyncHandler.js'));
  assert.ok(files.includes('securityLogger.js'));
});

test('validations: auth and order validation schemas exist', () => {
  const validationDir = path.join(__dirname, '..', 'validations');
  const files = fs.readdirSync(validationDir).filter(f => f.endsWith('.js'));
  assert.deepEqual(files.sort(), ['auth.validation.js', 'order.validation.js']);
});

test('entities export valid TypeORM EntitySchemas', () => {
  const AdminUser = require('../entities/AdminUser');
  const Product = require('../entities/Product');
  const Category = require('../entities/Category');
  const Order = require('../entities/Order');
  const OrderItem = require('../entities/OrderItem');
  assert.ok(AdminUser.options.name === 'AdminUser');
  assert.ok(Product.options.name === 'Product');
  assert.ok(Category.options.name === 'Category');
  assert.ok(Order.options.name === 'Order');
  assert.ok(OrderItem.options.name === 'OrderItem');
});

test('server.js imports required modules', () => {
  const content = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf-8');
  assert.ok(content.includes('./routes/products.routes'));
  assert.ok(content.includes('./routes/categories.routes'));
  assert.ok(content.includes('./routes/orders.routes'));
  assert.ok(content.includes('./routes/auth.routes'));
  assert.ok(content.includes('./routes/dashboard.routes'));
  assert.ok(content.includes('./routes/adminProducts.routes'));
  assert.ok(content.includes('./middleware/notFound'));
  assert.ok(content.includes('./middleware/errorHandler'));
  assert.ok(content.includes('connectMySQL'));
});

test('.env has required MySQL keys', () => {
  const env = fs.readFileSync(path.join(__dirname, '..', '..', '.env'), 'utf-8');
  assert.ok(env.includes('JWT_SECRET'));
  assert.ok(env.includes('JWT_REFRESH_SECRET'));
  assert.ok(env.includes('MYSQL_HOST'));
  assert.ok(env.includes('MYSQL_DATABASE'));
});
