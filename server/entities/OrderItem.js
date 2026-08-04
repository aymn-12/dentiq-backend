const { EntitySchema } = require('typeorm');

module.exports = new EntitySchema({
  name: 'OrderItem',
  tableName: 'order_items',
  columns: {
    id: {
      primary: true,
      type: 'varchar',
      length: 64,
    },
    orderId: {
      type: 'varchar',
      length: 64,
    },
    productId: {
      type: 'varchar',
      length: 64,
      nullable: true,
    },
    productName: {
      type: 'varchar',
      length: 255,
    },
    quantity: {
      type: 'int',
    },
    sellingPrice: {
      type: 'decimal',
      precision: 12,
      scale: 2,
    },
    costPrice: {
      type: 'decimal',
      precision: 12,
      scale: 2,
      default: 0,
    },
  },
  relations: {
    order: {
      target: 'Order',
      type: 'many-to-one',
      joinColumn: { name: 'orderId' },
      onDelete: 'CASCADE',
    },
    product: {
      target: 'Product',
      type: 'many-to-one',
      joinColumn: { name: 'productId' },
      nullable: true,
      onDelete: 'SET NULL',
    },
  },
});
