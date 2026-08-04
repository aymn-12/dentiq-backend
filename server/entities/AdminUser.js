const { EntitySchema } = require('typeorm');

module.exports = new EntitySchema({
  name: 'AdminUser',
  tableName: 'admin_users',
  columns: {
    id: {
      primary: true,
      type: 'varchar',
      length: 64,
    },
    name: {
      type: 'varchar',
      length: 255,
      default: '',
    },
    email: {
      type: 'varchar',
      length: 100,
      unique: true,
    },
    passwordHash: {
      type: 'varchar',
      length: 255,
    },
    role: {
      type: 'varchar',
      length: 50,
      default: 'ADMIN',
    },
    refreshToken: {
      type: 'text',
      nullable: true,
    },
    attempts: {
      type: 'int',
      default: 0,
    },
    lockUntil: {
      type: 'datetime',
      nullable: true,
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
});
