require('dotenv').config();
const { connectMySQL } = require('../config/typeorm');

async function resetOrdersAndReports() {
  try {
    console.log('Connecting to MySQL database...');
    const dataSource = await connectMySQL();

    console.log('Clearing OrderItems...');
    await dataSource.createQueryBuilder().delete().from('order_items').execute();

    console.log('Clearing Orders...');
    await dataSource.createQueryBuilder().delete().from('orders').execute();

    console.log('Clearing MonthlySummaries...');
    await dataSource.createQueryBuilder().delete().from('monthly_summaries').execute();

    console.log('\n✅ Orders, OrderItems, and MonthlySummaries have been completely reset!');
    console.log('The store is now fresh and ready for new orders starting today.');

    await dataSource.destroy();
    process.exit(0);
  } catch (error) {
    console.error('Error clearing data:', error);
    process.exit(1);
  }
}

resetOrdersAndReports();
