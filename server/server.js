require('dotenv').config();

const REQUIRED_ENV = ['MYSQL_HOST', 'MYSQL_DATABASE', 'MYSQL_USER', 'MYSQL_PASSWORD', 'JWT_SECRET', 'JWT_REFRESH_SECRET'];
for (const key of REQUIRED_ENV) {
  if (!process.env[key]) {
    console.error(`Missing required environment variable: ${key}`);
    process.exit(1);
  }
}

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const hpp = require('hpp');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const { connectMySQL } = require('./config/typeorm');
const securityLogger = require('./utils/securityLogger');
const { notFound } = require('./middleware/notFound');
const { errorHandler } = require('./middleware/errorHandler');

const productsRoutes = require('./routes/products.routes');
const categoriesRoutes = require('./routes/categories.routes');
const { publicRouter: publicOrdersRoutes, adminRouter: adminOrdersRoutes } = require('./routes/orders.routes');
const authRoutes = require('./routes/auth.routes');
const dashboardRoutes = require('./routes/dashboard.routes');
const adminProductsRoutes = require('./routes/adminProducts.routes');
const adminCategoriesRoutes = require('./routes/adminCategories.routes');
const monthlySummaryRoutes = require('./routes/monthlySummary.routes');

const app = express();
const PORT = process.env.PORT || 3000;

const CORS_ORIGINS = process.env.CORS_ORIGINS || 'http://localhost:3000,http://localhost:3001,https://dentiq-admin.vercel.app,https://dentiq-six.vercel.app,https://www.dentiq7.com,https://dentiq7.com';
const ORDER_RATE_MAX = parseInt(process.env.ORDER_RATE_MAX) || 5;
const ORDER_RATE_WINDOW = parseInt(process.env.ORDER_RATE_WINDOW_MS) || 60 * 1000;

const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
});

const orderLimiter = rateLimit({
  windowMs: ORDER_RATE_WINDOW,
  max: ORDER_RATE_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    securityLogger.warn('Order rate limit exceeded', { ip: req.ip });
    res.status(429).json({ success: false, errors: ['طلبات كثيرة جداً، الرجاء الانتظار'] });
  },
});

app.use(helmet());

app.use(cors({
  origin: CORS_ORIGINS.split(',').map(s => s.trim()),
  credentials: true,
}));

app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: false, limit: '100kb' }));
app.use(hpp());

app.use(morgan(':method :url :status :res[content-length] - :response-time ms', {
  stream: { write: (msg) => securityLogger.info(msg.trim()) },
}));

app.use('/api', globalLimiter);

app.use('/api/products', productsRoutes);
app.use('/api/categories', categoriesRoutes);
app.use('/api/orders', orderLimiter, publicOrdersRoutes);

app.use('/api/admin/auth', authRoutes);
app.use('/api/admin/orders', adminOrdersRoutes);
app.use('/api/admin/dashboard', dashboardRoutes);
app.use('/api/admin/products', adminProductsRoutes);
app.use('/api/admin/categories', adminCategoriesRoutes);
app.use('/api/admin/monthly-summary', monthlySummaryRoutes);

app.use('/api', notFound);
app.use(errorHandler);

async function start() {
  await connectMySQL();

  const { startMonthlySummaryJob } = require('./jobs/monthlySummary.job');
  await startMonthlySummaryJob();

  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}

start();

