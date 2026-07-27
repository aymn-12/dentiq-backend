const sanitizeHtml = require('sanitize-html');

const SANITIZE_OPTIONS = {
  allowedTags: [],
  allowedAttributes: {},
  disallowedTagsMode: 'discard',
};

function sanitizeValue(value) {
  if (typeof value === 'string') {
    return sanitizeHtml(value, SANITIZE_OPTIONS).trim();
  }
  if (Array.isArray(value)) {
    return value.map(sanitizeValue);
  }
  if (value && typeof value === 'object') {
    const sanitized = {};
    for (const key of Object.keys(value)) {
      sanitized[key] = sanitizeValue(value[key]);
    }
    return sanitized;
  }
  return value;
}

function validate(schema) {
  return (req, res, next) => {
    const { error, value } = schema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
      context: { body: req.body },
    });

    if (error) {
      const errors = error.details.map(detail => detail.message);
      return res.status(400).json({ success: false, errors });
    }

    req.body = sanitizeValue(value);
    next();
  };
}

module.exports = { validate };
