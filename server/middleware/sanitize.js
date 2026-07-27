const MONGO_OPERATORS = /[$\{\}]/;

function sanitizeParams(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  const clean = Array.isArray(obj) ? [] : {};
  for (const key of Object.keys(obj)) {
    if (MONGO_OPERATORS.test(key)) continue;
    const val = obj[key];
    if (typeof val === 'string' && MONGO_OPERATORS.test(val)) {
      clean[key] = val.replace(/[$\{\}]/g, '');
    } else if (typeof val === 'object' && val !== null) {
      clean[key] = sanitizeParams(val);
    } else {
      clean[key] = val;
    }
  }
  return clean;
}

function sanitize(req, res, next) {
  req.query = sanitizeParams(req.query);
  req.params = sanitizeParams(req.params);
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeParams(req.body);
  }
  next();
}

module.exports = { sanitize };
