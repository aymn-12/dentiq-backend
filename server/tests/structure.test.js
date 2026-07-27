const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

test('models: only 5 required models exist', () => {
  const modelsDir = path.join(__dirname, '..', 'models');
  const files = fs.readdirSync(modelsDir).filter(f => f.endsWith('.js'));
  assert.deepEqual(files.sort(), ['AdminUser.js', 'Category.js', 'Order.js', 'OrderItem.js', 'Product.js']);
});

test('routes: all required route files exist', () => {
  const routesDir = path.join(__dirname, '..', 'routes');
  const files = fs.readdirSync(routesDir).filter(f => f.endsWith('.js'));
  const expected = ['adminProducts.routes.js', 'auth.routes.js', 'categories.routes.js', 'dashboard.routes.js', 'orders.routes.js', 'products.routes.js'];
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

test('models export valid mongoose schemas', () => {
  const AdminUser = require('../models/AdminUser');
  const Product = require('../models/Product');
  const Category = require('../models/Category');
  const Order = require('../models/Order');
  const OrderItem = require('../models/OrderItem');
  assert.ok(AdminUser.prototype);
  assert.ok(Product.prototype);
  assert.ok(Category.prototype);
  assert.ok(Order.prototype);
  assert.ok(OrderItem.prototype);
});

test('no legacy files or directories exist', () => {
  const legacy = [
    'server/db.js', 'server/data', 'server/create-admin.js',
    'server/models/Admin.js', 'server/models/User.js',
    'server/models/Address.js', 'server/models/Brand.js',
    'server/models/Review.js', 'server/models/Wishlist.js',
    'server/models/Cart.js', 'server/routes/brands.routes.js',
    'server/routes/cart.routes.js', 'server/routes/customers.routes.js',
    'server/routes/reviews.routes.js', 'server/routes/wishlist.routes.js',
    'server/utils/pricing.js', 'server/uploads', 'public', 'index.html',
  ];
  for (const file of legacy) {
    assert.ok(!fs.existsSync(path.join(__dirname, '..', '..', file)), `Legacy: ${file}`);
  }
});

test('order statuses are correct', () => {
  const Order = require('../models/Order');
  assert.deepEqual(Order.ORDER_STATUSES, ['PENDING', 'CONFIRMED', 'PREPARING', 'COMPLETED', 'CANCELLED']);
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
  assert.ok(!content.includes('cart'));
  assert.ok(!content.includes('brands'));
  assert.ok(!content.includes('customers'));
  assert.ok(!content.includes('reviews'));
  assert.ok(!content.includes('wishlist'));
});

test('.env has required keys', () => {
  const env = fs.readFileSync(path.join(__dirname, '..', '..', '.env'), 'utf-8');
  assert.ok(env.includes('JWT_SECRET'));
  assert.ok(env.includes('JWT_REFRESH_SECRET'));
  assert.ok(env.includes('MONGODB_URI'));
  assert.ok(!env.includes('STORE_NAME'));
});

test('AdminUser has lockout fields', () => {
  const AdminUser = require('../models/AdminUser');
  assert.ok(AdminUser.MAX_LOGIN_ATTEMPTS > 0);
  assert.ok(AdminUser.LOCK_TIME > 0);
});
