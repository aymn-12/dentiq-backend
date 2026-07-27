const r2Service = require('./r2.service');

const storage = {
  async uploadProductImage(productId, buffer, mimetype, originalname) {
    return r2Service.uploadProductImage(productId, buffer, mimetype, originalname);
  },

  async deleteImage(key) {
    return r2Service.deleteImage(key);
  },

  async deleteImages(keys) {
    return r2Service.deleteImages(keys);
  },

  async uploadFile(prefix, id, buffer, mimetype, originalname) {
    return r2Service.uploadFile(prefix, id, buffer, mimetype, originalname);
  },

  keyFromUrl(url) {
    return r2Service.keyFromUrl(url);
  },
};

module.exports = storage;
