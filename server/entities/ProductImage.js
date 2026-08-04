const { EntitySchema } = require('typeorm');

module.exports = new EntitySchema({
  name: 'ProductImage',
  tableName: 'product_images',
  columns: {
    id: {
      primary: true,
      type: 'int',
      generated: true,
    },
    productId: {
      type: 'varchar',
      length: 64,
    },
    url: {
      type: 'varchar',
      length: 1000,
    },
    key: {
      type: 'varchar',
      length: 500,
    },
    createdAt: {
      type: 'datetime',
      createDate: true,
    },
  },
  relations: {
    product: {
      target: 'Product',
      type: 'many-to-one',
      joinColumn: { name: 'productId' },
      onDelete: 'CASCADE',
    },
  },
});
