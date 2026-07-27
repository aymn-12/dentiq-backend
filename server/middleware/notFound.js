const { AppError } = require('../utils/AppError');

function notFound(req, res, next) {
  next(new AppError('الرابط غير موجود', 404));
}

module.exports = { notFound };
