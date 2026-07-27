const multer = require('multer');
const ALLOWED_MIMES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MAX_IMAGE_COUNT = parseInt(process.env.MAX_IMAGE_COUNT) || 5;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter(req, file, cb) {
    if (!ALLOWED_MIMES.includes(file.mimetype)) {
      const err = new Error('نوع الملف غير مدعوم. الأنواع المسموحة: JPEG, PNG, WebP');
      err.code = 'INVALID_FILE_TYPE';
      return cb(err, false);
    }
    cb(null, true);
  },
});

module.exports = { upload, MAX_IMAGE_COUNT, ALLOWED_MIMES, MAX_FILE_SIZE };
