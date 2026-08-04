const { EntitySchema } = require('typeorm');

module.exports = new EntitySchema({
  name: 'MonthlySummary',
  tableName: 'monthly_summaries',
  columns: {
    id: {
      primary: true,
      type: 'varchar',
      length: 64,
    },
    month: {
      type: 'int',
    },
    year: {
      type: 'int',
    },
    totalOrders: {
      type: 'int',
      default: 0,
    },
    pendingOrders: {
      type: 'int',
      default: 0,
    },
    confirmedOrders: {
      type: 'int',
      default: 0,
    },
    preparingOrders: {
      type: 'int',
      default: 0,
    },
    completedOrders: {
      type: 'int',
      default: 0,
    },
    cancelledOrders: {
      type: 'int',
      default: 0,
    },
    totalSales: {
      type: 'decimal',
      precision: 14,
      scale: 2,
      default: 0,
    },
    totalCosts: {
      type: 'decimal',
      precision: 14,
      scale: 2,
      default: 0,
    },
    totalProfit: {
      type: 'decimal',
      precision: 14,
      scale: 2,
      default: 0,
    },
    totalProducts: {
      type: 'int',
      default: 0,
    },
    activeProducts: {
      type: 'int',
      default: 0,
    },
    outOfStockProducts: {
      type: 'int',
      default: 0,
    },
    archivedAt: {
      type: 'datetime',
      nullable: true,
    },
  },
  uniques: [
    {
      name: 'UQ_MONTH_YEAR',
      columns: ['year', 'month'],
    },
  ],
});
