const cron = require('node-cron');
const { AppDataSource } = require('../config/typeorm');
const crypto = require('crypto');

const TIMEZONE = 'Asia/Baghdad';

function getCurrentMonthBaghdad() {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIMEZONE,
    year: 'numeric',
    month: '2-digit',
  });
  const parts = formatter.format(now).split('-');
  return { year: parseInt(parts[0]), month: parseInt(parts[1]) };
}

function getMonthBoundaries(year, month) {
  const startStr = `${year}-${String(month).padStart(2, '0')}-01T00:00:00+03:00`;
  let ny = year, nm = month + 1;
  if (nm > 12) { ny++; nm = 1; }
  const endStr = `${ny}-${String(nm).padStart(2, '0')}-01T00:00:00+03:00`;
  return {
    start: new Date(startStr),
    end: new Date(endStr),
  };
}

async function aggregateMonth(year, month) {
  const { start, end } = getMonthBoundaries(year, month);

  const orderRepo = AppDataSource.getRepository('Order');
  const prodRepo = AppDataSource.getRepository('Product');
  const itemRepo = AppDataSource.getRepository('OrderItem');

  const orders = await orderRepo.createQueryBuilder('o')
    .where('o.createdAt >= :start AND o.createdAt < :end', { start, end })
    .getMany();

  let totalOrders = orders.length;
  let pendingOrders = 0;
  let confirmedOrders = 0;
  let preparingOrders = 0;
  let completedOrders = 0;
  let cancelledOrders = 0;
  let totalSales = 0;

  for (const o of orders) {
    if (o.status === 'PENDING') pendingOrders++;
    else if (o.status === 'CONFIRMED') confirmedOrders++;
    else if (o.status === 'PREPARING') preparingOrders++;
    else if (o.status === 'COMPLETED') {
      completedOrders++;
      totalSales += parseFloat(o.totalAmount) || 0;
    } else if (o.status === 'CANCELLED') cancelledOrders++;
  }

  const products = await prodRepo.find();
  let totalProducts = products.length;
  let activeProducts = 0;
  let outOfStockProducts = 0;

  for (const p of products) {
    if (p.isActive) activeProducts++;
    if ((p.stock || 0) === 0) outOfStockProducts++;
  }

  const completedOrderItems = await itemRepo.createQueryBuilder('item')
    .innerJoin('orders', 'o', 'item.orderId = o.id')
    .where('o.status = :status AND o.createdAt >= :start AND o.createdAt < :end', { status: 'COMPLETED', start, end })
    .getMany();

  let totalCosts = 0;
  for (const item of completedOrderItems) {
    totalCosts += (item.quantity || 0) * (parseFloat(item.costPrice) || 0);
  }

  return {
    month,
    year,
    totalOrders,
    pendingOrders,
    confirmedOrders,
    preparingOrders,
    completedOrders,
    cancelledOrders,
    totalSales,
    totalCosts,
    totalProfit: totalSales - totalCosts,
    totalProducts,
    activeProducts,
    outOfStockProducts,
  };
}

async function snapshotMonth(year, month) {
  const summaryRepo = AppDataSource.getRepository('MonthlySummary');
  const existing = await summaryRepo.findOneBy({ year, month });
  if (existing) {
    console.log(`[MonthlySummary] Already exists for ${year}-${month}, skipping.`);
    return null;
  }

  const data = await aggregateMonth(year, month);
  const record = summaryRepo.create({
    id: crypto.randomBytes(12).toString('hex'),
    ...data,
    archivedAt: new Date(),
  });
  await summaryRepo.save(record);
  console.log(`[MonthlySummary] Archived ${year}-${month}: ${record.totalOrders} orders, ${(record.totalSales).toLocaleString()} sales`);
  return record;
}

async function backfillAll() {
  const orderRepo = AppDataSource.getRepository('Order');
  const oldest = await orderRepo.createQueryBuilder('o')
    .orderBy('o.createdAt', 'ASC')
    .getOne();

  if (!oldest) {
    console.log('[MonthlySummary] No orders found, skipping backfill.');
    return;
  }

  const { year: curYear, month: curMonth } = getCurrentMonthBaghdad();
  const oldestBaghdad = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIMEZONE, year: 'numeric', month: '2-digit',
  }).format(new Date(oldest.createdAt));
  const [oldYear, oldMonth] = oldestBaghdad.split('-').map(Number);

  let count = 0;
  let y = oldYear, m = oldMonth;
  while (y < curYear || (y === curYear && m < curMonth)) {
    await snapshotMonth(y, m);
    count++;
    m++;
    if (m > 12) { m = 1; y++; }
  }

  console.log(`[MonthlySummary] Backfill complete. ${count} months archived.`);
}

async function snapshotLastMonth() {
  const { year, month } = getCurrentMonthBaghdad();
  let prevMonth = month - 1;
  let prevYear = year;
  if (prevMonth < 1) { prevMonth = 12; prevYear--; }
  return snapshotMonth(prevYear, prevMonth);
}

async function startMonthlySummaryJob() {
  const summaryRepo = AppDataSource.getRepository('MonthlySummary');
  const existingCount = await summaryRepo.count();

  if (existingCount === 0) {
    console.log('[MonthlySummary] No archives found. Running backfill...');
    await backfillAll();
  }

  cron.schedule('0 1 * * *', async () => {
    console.log('[MonthlySummary] Daily check running...');
    try {
      await snapshotLastMonth();
    } catch (err) {
      console.error('[MonthlySummary] Job failed:', err);
    }
  }, {
    timezone: TIMEZONE,
  });

  console.log(`[MonthlySummary] Daily cron scheduled at 1:00 AM ${TIMEZONE}`);
}

module.exports = {
  startMonthlySummaryJob,
  snapshotMonth,
  backfillAll,
  aggregateMonth,
};
