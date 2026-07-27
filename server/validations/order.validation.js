const Joi = require('joi');

const objectIdPattern = /^[0-9a-fA-F]{24}$/;

const FORBIDDEN_FIELDS = ['price', 'totalAmount', 'subtotal', 'discount', 'total', 'amount'];

function noFinancialFields(value, helpers) {
  const body = helpers.prefs.context?.body;
  if (!body) return value;

  for (const field of FORBIDDEN_FIELDS) {
    if (field in body) {
      return helpers.message(`لا يمكن إرسال حقل مالي: ${field}`);
    }
  }
  return value;
}

const itemSchema = Joi.object({
  productId: Joi.string()
    .pattern(objectIdPattern)
    .required()
    .messages({
      'string.empty': 'معرف المنتج مطلوب',
      'string.pattern.base': 'معرف المنتج غير صالح',
      'any.required': 'معرف المنتج مطلوب',
    }),

  quantity: Joi.number()
    .integer()
    .min(1)
    .max(100)
    .required()
    .messages({
      'number.base': 'الكمية يجب أن تكون رقماً',
      'number.integer': 'الكمية يجب أن تكون رقماً صحيحاً',
      'number.min': 'الكمية يجب أن تكون 1 على الأقل',
      'number.max': 'الكمية لا يمكن أن تتجاوز 100',
      'any.required': 'الكمية مطلوبة',
    }),
}).unknown(false);

const createOrderSchema = Joi.object({
  customerName: Joi.string()
    .trim()
    .min(2)
    .max(100)
    .required()
    .messages({
      'string.empty': 'اسم العميل مطلوب',
      'string.min': 'اسم العميل يجب أن يكون حرفين على الأقل',
      'string.max': 'اسم العميل طويل جداً',
      'any.required': 'اسم العميل مطلوب',
    }),

  phoneNumber: Joi.string()
    .trim()
    .custom((value, helpers) => {
      const normalized = value.replace(/[\s\-\(\)\.\+]+/g, '');
      if (normalized.length < 7 || normalized.length > 20) {
        return helpers.message('رقم الهاتف يجب أن يكون بين 7 و 20 رقم');
      }
      if (!/^\d+$/.test(normalized)) {
        return helpers.message('رقم الهاتف يجب أن يحتوي على أرقام فقط');
      }
      return normalized;
    }, 'Phone normalization')
    .required()
    .messages({
      'string.empty': 'رقم الهاتف مطلوب',
      'any.required': 'رقم الهاتف مطلوب',
    }),

  city: Joi.string()
    .trim()
    .max(50)
    .required()
    .messages({
      'string.empty': 'المدينة مطلوبة',
      'string.max': 'اسم المدينة طويل جداً',
      'any.required': 'المدينة مطلوبة',
    }),

  area: Joi.string()
    .trim()
    .max(100)
    .required()
    .messages({
      'string.empty': 'المنطقة مطلوبة',
      'string.max': 'اسم المنطقة طويل جداً',
      'any.required': 'المنطقة مطلوبة',
    }),

  deliveryAddress: Joi.string()
    .trim()
    .min(5)
    .max(300)
    .required()
    .messages({
      'string.empty': 'العنوان مطلوب',
      'string.min': 'العنوان يجب أن يكون 5 أحرف على الأقل',
      'string.max': 'العنوان طويل جداً',
      'any.required': 'العنوان مطلوب',
    }),

  notes: Joi.string()
    .trim()
    .max(500)
    .optional()
    .allow('')
    .messages({
      'string.max': 'الملاحظات طويلة جداً',
    }),

  items: Joi.array()
    .min(1)
    .max(50)
    .required()
    .items(itemSchema)
    .messages({
      'array.min': 'يجب إضافة منتج واحد على الأقل',
      'array.max': 'لا يمكن إضافة أكثر من 50 منتج',
      'array.base': 'المنتجات يجب أن تكون مصفوفة',
      'any.required': 'المنتجات مطلوبة',
    }),
}).custom(noFinancialFields, 'Financial fields check');

const updateOrderStatusSchema = Joi.object({
  status: Joi.string()
    .valid('PENDING', 'CONFIRMED', 'PREPARING', 'COMPLETED', 'CANCELLED')
    .required()
    .messages({
      'any.only': 'حالة الطلب غير صحيحة',
      'string.empty': 'حالة الطلب مطلوبة',
      'any.required': 'حالة الطلب مطلوبة',
    }),
});

module.exports = { createOrderSchema, updateOrderStatusSchema };
