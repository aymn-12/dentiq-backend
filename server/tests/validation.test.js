const test = require('node:test');
const assert = require('node:assert/strict');
const { createOrderSchema, updateOrderStatusSchema } = require('../validations/order.validation');
const { validate } = require('../middleware/validate');

function validateSync(schema, data) {
  let statusCode, body;
  const req = { body: data };
  const res = {
    status(code) { statusCode = code; return this; },
    json(obj) { body = obj; },
  };
  validate(schema)(req, res, () => {
    statusCode = null;
    body = req.body;
  });
  return { statusCode, body };
}

test('valid order passes validation', () => {
  const result = validateSync(createOrderSchema, {
    customerName: 'Ahmed Ali',
    phoneNumber: '07701234567',
    city: 'Baghdad',
    area: 'Mansour',
    deliveryAddress: 'Street 10 Building 5',
    notes: 'Call before delivery',
    items: [{ productId: '507f1f77bcf86cd799439011', quantity: 2 }],
  });

  assert.equal(result.statusCode, null);
  assert.equal(result.body.customerName, 'Ahmed Ali');
  assert.equal(result.body.phoneNumber, '07701234567');
  assert.equal(result.body.notes, 'Call before delivery');
});

test('phone number normalization removes separators', () => {
  const result = validateSync(createOrderSchema, {
    customerName: 'Ahmed Ali',
    phoneNumber: '0770 123-4567',
    city: 'Baghdad',
    area: 'Mansour',
    deliveryAddress: 'Street 10 Building 5',
    items: [{ productId: '507f1f77bcf86cd799439011', quantity: 1 }],
  });

  assert.equal(result.statusCode, null);
  assert.equal(result.body.phoneNumber, '07701234567');
});

test('rejects missing customerName', () => {
  const result = validateSync(createOrderSchema, {
    phoneNumber: '07701234567',
    city: 'Baghdad',
    area: 'Mansour',
    deliveryAddress: 'Street 10',
    items: [{ productId: '507f1f77bcf86cd799439011', quantity: 1 }],
  });

  assert.equal(result.statusCode, 400);
  assert.equal(result.body.success, false);
  assert.ok(result.body.errors.some(e => e.includes('اسم العميل')));
});

test('rejects short customerName', () => {
  const result = validateSync(createOrderSchema, {
    customerName: 'A',
    phoneNumber: '07701234567',
    city: 'Baghdad',
    area: 'Mansour',
    deliveryAddress: 'Street 10',
    items: [{ productId: '507f1f77bcf86cd799439011', quantity: 1 }],
  });

  assert.equal(result.statusCode, 400);
  assert.ok(result.body.errors.some(e => e.includes('حرفين')));
});

test('rejects long customerName', () => {
  const result = validateSync(createOrderSchema, {
    customerName: 'A'.repeat(101),
    phoneNumber: '07701234567',
    city: 'Baghdad',
    area: 'Mansour',
    deliveryAddress: 'Street 10',
    items: [{ productId: '507f1f77bcf86cd799439011', quantity: 1 }],
  });

  assert.equal(result.statusCode, 400);
  assert.ok(result.body.errors.some(e => e.includes('طويل')));
});

test('rejects missing phoneNumber', () => {
  const result = validateSync(createOrderSchema, {
    customerName: 'Ahmed',
    city: 'Baghdad',
    area: 'Mansour',
    deliveryAddress: 'Street 10',
    items: [{ productId: '507f1f77bcf86cd799439011', quantity: 1 }],
  });

  assert.equal(result.statusCode, 400);
  assert.ok(result.body.errors.some(e => e.includes('هاتف')));
});

test('rejects short phoneNumber after normalization', () => {
  const shortPhone = '12345';
  const normalized = shortPhone.replace(/[\s\-\(\)\.]+/g, '');
  assert.equal(normalized.length, 5);

  const result = validateSync(createOrderSchema, {
    customerName: 'Ahmed',
    phoneNumber: shortPhone,
    city: 'Baghdad',
    area: 'Mansour',
    deliveryAddress: 'Street 10',
    items: [{ productId: '507f1f77bcf86cd799439011', quantity: 1 }],
  });

  assert.equal(result.statusCode, 400);
  assert.ok(result.body.errors.some(e => e.includes('هاتف')));
});

test('rejects missing city', () => {
  const result = validateSync(createOrderSchema, {
    customerName: 'Ahmed',
    phoneNumber: '07701234567',
    area: 'Mansour',
    deliveryAddress: 'Street 10',
    items: [{ productId: '507f1f77bcf86cd799439011', quantity: 1 }],
  });

  assert.equal(result.statusCode, 400);
  assert.ok(result.body.errors.some(e => e.includes('مدينة')));
});

test('rejects missing area', () => {
  const result = validateSync(createOrderSchema, {
    customerName: 'Ahmed',
    phoneNumber: '07701234567',
    city: 'Baghdad',
    deliveryAddress: 'Street 10',
    items: [{ productId: '507f1f77bcf86cd799439011', quantity: 1 }],
  });

  assert.equal(result.statusCode, 400);
  assert.ok(result.body.errors.some(e => e.includes('منطقة')));
});

test('rejects short deliveryAddress', () => {
  const result = validateSync(createOrderSchema, {
    customerName: 'Ahmed',
    phoneNumber: '07701234567',
    city: 'Baghdad',
    area: 'Mansour',
    deliveryAddress: 'AB',
    items: [{ productId: '507f1f77bcf86cd799439011', quantity: 1 }],
  });

  assert.equal(result.statusCode, 400);
  assert.ok(result.body.errors.some(e => e.includes('أحرف')));
});

test('rejects empty items array', () => {
  const result = validateSync(createOrderSchema, {
    customerName: 'Ahmed',
    phoneNumber: '07701234567',
    city: 'Baghdad',
    area: 'Mansour',
    deliveryAddress: 'Street 10',
    items: [],
  });

  assert.equal(result.statusCode, 400);
  assert.ok(result.body.errors.some(e => e.includes('منتج')));
});

test('rejects missing items', () => {
  const result = validateSync(createOrderSchema, {
    customerName: 'Ahmed',
    phoneNumber: '07701234567',
    city: 'Baghdad',
    area: 'Mansour',
    deliveryAddress: 'Street 10',
  });

  assert.equal(result.statusCode, 400);
  assert.ok(result.body.errors.some(e => e.includes('منتج')));
});

test('rejects invalid productId', () => {
  const result = validateSync(createOrderSchema, {
    customerName: 'Ahmed',
    phoneNumber: '07701234567',
    city: 'Baghdad',
    area: 'Mansour',
    deliveryAddress: 'Street 10',
    items: [{ productId: 'not-a-valid-id', quantity: 1 }],
  });

  assert.equal(result.statusCode, 400);
  assert.ok(result.body.errors.some(e => e.includes('معرف المنتج')));
});

test('rejects quantity less than 1', () => {
  const result = validateSync(createOrderSchema, {
    customerName: 'Ahmed',
    phoneNumber: '07701234567',
    city: 'Baghdad',
    area: 'Mansour',
    deliveryAddress: 'Street 10',
    items: [{ productId: '507f1f77bcf86cd799439011', quantity: 0 }],
  });

  assert.equal(result.statusCode, 400);
  assert.ok(result.body.errors.some(e => e.includes('الكمية')));
});

test('rejects quantity greater than 100', () => {
  const result = validateSync(createOrderSchema, {
    customerName: 'Ahmed',
    phoneNumber: '07701234567',
    city: 'Baghdad',
    area: 'Mansour',
    deliveryAddress: 'Street 10',
    items: [{ productId: '507f1f77bcf86cd799439011', quantity: 101 }],
  });

  assert.equal(result.statusCode, 400);
  assert.ok(result.body.errors.some(e => e.includes('الكمية')));
});

test('rejects more than 50 items', () => {
  const items = Array.from({ length: 51 }, (_, i) => ({
    productId: '507f1f77bcf86cd799439011',
    quantity: 1,
  }));

  const result = validateSync(createOrderSchema, {
    customerName: 'Ahmed',
    phoneNumber: '07701234567',
    city: 'Baghdad',
    area: 'Mansour',
    deliveryAddress: 'Street 10',
    items,
  });

  assert.equal(result.statusCode, 400);
  assert.ok(result.body.errors.some(e => e.includes('50')));
});

test('notes is optional and can be empty', () => {
  const result1 = validateSync(createOrderSchema, {
    customerName: 'Ahmed',
    phoneNumber: '07701234567',
    city: 'Baghdad',
    area: 'Mansour',
    deliveryAddress: 'Street 10',
    items: [{ productId: '507f1f77bcf86cd799439011', quantity: 1 }],
  });
  assert.equal(result1.statusCode, null);

  const result2 = validateSync(createOrderSchema, {
    customerName: 'Ahmed',
    phoneNumber: '07701234567',
    city: 'Baghdad',
    area: 'Mansour',
    deliveryAddress: 'Street 10',
    notes: '',
    items: [{ productId: '507f1f77bcf86cd799439011', quantity: 1 }],
  });
  assert.equal(result2.statusCode, null);
});

test('rejects long notes', () => {
  const result = validateSync(createOrderSchema, {
    customerName: 'Ahmed',
    phoneNumber: '07701234567',
    city: 'Baghdad',
    area: 'Mansour',
    deliveryAddress: 'Street 10',
    notes: 'X'.repeat(501),
    items: [{ productId: '507f1f77bcf86cd799439011', quantity: 1 }],
  });

  assert.equal(result.statusCode, 400);
  assert.ok(result.body.errors.some(e => e.includes('ملاحظات')));
});

test('multiple validation errors at once', () => {
  const result = validateSync(createOrderSchema, {
    customerName: '',
    phoneNumber: '',
    city: '',
    area: '',
    deliveryAddress: '',
    items: [],
  });

  assert.equal(result.statusCode, 400);
  assert.ok(result.body.errors.length >= 5);
});

test('valid order status update', () => {
  const result = validateSync(updateOrderStatusSchema, { status: 'CONFIRMED' });
  assert.equal(result.statusCode, null);
  assert.equal(result.body.status, 'CONFIRMED');
});

test('rejects invalid order status', () => {
  const result = validateSync(updateOrderStatusSchema, { status: 'INVALID' });
  assert.equal(result.statusCode, 400);
  assert.ok(result.body.errors.some(e => e.includes('حالة')));
});

test('rejects missing status', () => {
  const result = validateSync(updateOrderStatusSchema, {});
  assert.equal(result.statusCode, 400);
  assert.ok(result.body.errors.some(e => e.includes('حالة')));
});

test('phone normalization strips dots and parens', () => {
  const result = validateSync(createOrderSchema, {
    customerName: 'Test',
    phoneNumber: '(0770) 123.4567',
    city: 'City',
    area: 'Area',
    deliveryAddress: 'Street 10 Building 5',
    items: [{ productId: '507f1f77bcf86cd799439011', quantity: 1 }],
  });
  assert.equal(result.statusCode, null);
  assert.equal(result.body.phoneNumber, '07701234567');
});

test('trims whitespace from strings', () => {
  const result = validateSync(createOrderSchema, {
    customerName: '  Ahmed Ali  ',
    phoneNumber: '  07701234567  ',
    city: '  Baghdad  ',
    area: '  Mansour  ',
    deliveryAddress: '  Street 10  ',
    items: [{ productId: '507f1f77bcf86cd799439011', quantity: 1 }],
  });
  assert.equal(result.statusCode, null);
  assert.equal(result.body.customerName, 'Ahmed Ali');
  assert.equal(result.body.city, 'Baghdad');
  assert.equal(result.body.deliveryAddress, 'Street 10');
});

test('stripUnknown removes extra fields', () => {
  const result = validateSync(createOrderSchema, {
    customerName: 'Ahmed',
    phoneNumber: '07701234567',
    city: 'Baghdad',
    area: 'Mansour',
    deliveryAddress: 'Street 10',
    items: [{ productId: '507f1f77bcf86cd799439011', quantity: 1 }],
    extraField: 'should be stripped',
    admin: true,
  });
  assert.equal(result.statusCode, null);
  assert.equal(result.body.extraField, undefined);
  assert.equal(result.body.admin, undefined);
});
