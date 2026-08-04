require('dotenv').config();
const { DataSource } = require('typeorm');

const AppDataSource = new DataSource({
  type: 'mysql',
  host: process.env.MYSQL_HOST,
  port: parseInt(process.env.MYSQL_PORT, 10) || 16083,
  username: process.env.MYSQL_USER,
  password: process.env.MYSQL_PASSWORD,
  database: process.env.MYSQL_DATABASE,
  ssl: process.env.MYSQL_SSL === 'true' ? { rejectUnauthorized: false } : false,
  synchronize: true, // Auto-create tables in dev/migration mode
  logging: false,
  entities: [
    require('../entities/AdminUser'),
    require('../entities/Category'),
    require('../entities/Product'),
    require('../entities/ProductImage'),
    require('../entities/Order'),
    require('../entities/OrderItem'),
    require('../entities/MonthlySummary'),
  ],
});

async function connectMySQL() {
  if (!AppDataSource.isInitialized) {
    await AppDataSource.initialize();
    console.log('MySQL (TypeORM) connected successfully');
  }
  return AppDataSource;
}

module.exports = { AppDataSource, connectMySQL };
