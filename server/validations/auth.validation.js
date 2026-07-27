const Joi = require('joi');

const loginSchema = Joi.object({
  email: Joi.string()
    .email()
    .required()
    .messages({
      'string.email': 'البريد الإلكتروني غير صالح',
      'string.empty': 'البريد الإلكتروني مطلوب',
      'any.required': 'البريد الإلكتروني مطلوب',
    }),
  password: Joi.string()
    .min(6)
    .max(128)
    .required()
    .messages({
      'string.min': 'كلمة المرور يجب أن تكون 6 أحرف على الأقل',
      'string.max': 'كلمة المرور طويلة جداً',
      'string.empty': 'كلمة المرور مطلوبة',
      'any.required': 'كلمة المرور مطلوبة',
    }),
});

const refreshSchema = Joi.object({
  refreshToken: Joi.string()
    .required()
    .messages({
      'string.empty': 'رمز التحديث مطلوب',
      'any.required': 'رمز التحديث مطلوب',
    }),
});

module.exports = { loginSchema, refreshSchema };
