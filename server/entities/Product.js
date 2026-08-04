const { EntitySchema } = require('typeorm');

module.exports = new EntitySchema({
  name: 'Product',
  tableName: 'products',
  columns: {
    id: {
      primary: true,
      type: 'varchar',
      length: 64,
    },
    name: {
      type: 'varchar',
      length: 255,
    },
    description: {
      type: 'text',
      nullable: true,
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
    categoryId: {
      type: 'varchar',
      length: 64,
      nullable: true,
    },
    stock: {
      type: 'int',
      default: 0,
    },
    isActive: {
      type: 'boolean',
      default: true,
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
    category: {
      target: 'Category',
      type: 'many-to-one',
      joinColumn: { name: 'categoryId' },
      nullable: true,
      onDelete: 'SET NULL',
    },
    images: {
      target: 'ProductImage',
      type: 'one-to-many',
      inverseSide: 'product',
      cascade: true,
    },
  },
});
