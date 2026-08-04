const { EntitySchema } = require('typeorm');

module.exports = new EntitySchema({
  name: 'Order',
  tableName: 'orders',
  columns: {
    id: {
      primary: true,
      type: 'varchar',
      length: 64,
    },
    customerName: {
      type: 'varchar',
      length: 100,
    },
    phoneNumber: {
      type: 'varchar',
      length: 20,
    },
    deliveryAddress: {
      type: 'varchar',
      length: 500,
    },
    city: {
      type: 'varchar',
      length: 100,
    },
    area: {
      type: 'varchar',
      length: 100,
    },
    notes: {
      type: 'text',
      nullable: true,
    },
    status: {
      type: 'varchar',
      length: 50,
      default: 'PENDING',
    },
    totalAmount: {
      type: 'decimal',
      precision: 12,
      scale: 2,
    },
    createdAt: {
      type: 'datetime',
      createDate: true,
    },
    updatedAt: {
      type: 'datetime',
      updateDate: true,
    },
  },
  relations: {
    items: {
      target: 'OrderItem',
      type: 'one-to-many',
      inverseSide: 'order',
      cascade: true,
    },
  },
});
