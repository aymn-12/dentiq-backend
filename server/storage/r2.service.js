const { S3Client, PutObjectCommand, DeleteObjectCommand, DeleteObjectsCommand } = require('@aws-sdk/client-s3');
const { randomUUID } = require('crypto');
const path = require('path');

class R2Service {
  constructor() {
    this.client = null;
    this.bucket = '';
    this.publicUrl = '';
  }

  isConfigured() {
    return !!(process.env.R2_ACCOUNT_ID && process.env.R2_ACCESS_KEY_ID && process.env.R2_SECRET_ACCESS_KEY && process.env.R2_BUCKET_NAME && process.env.R2_PUBLIC_URL);
  }

  ensureClient() {
    if (!this.client) {
      this.client = new S3Client({
        region: 'auto',
        endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
        credentials: {
          accessKeyId: process.env.R2_ACCESS_KEY_ID,
          secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
        },
      });
      this.bucket = process.env.R2_BUCKET_NAME;
      this.publicUrl = process.env.R2_PUBLIC_URL.replace(/\/+$/, '');
    }
  }

  async uploadProductImage(productId, buffer, mimetype, originalname) {
    this.ensureClient();
    const ext = path.extname(originalname) || '.jpg';
    const key = `products/${productId}/${randomUUID()}${ext}`;

    await this.client.send(new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      Body: buffer,
      ContentType: mimetype,
    }));

    return { url: `${this.publicUrl}/${key}`, key };
  }

  async deleteImage(key) {
    this.ensureClient();
    await this.client.send(new DeleteObjectCommand({
      Bucket: this.bucket,
      Key: key,
    }));
  }

  async deleteImages(keys) {
    if (!keys || keys.length === 0) return;
    this.ensureClient();
    await this.client.send(new DeleteObjectsCommand({
      Bucket: this.bucket,
      Delete: { Objects: keys.map(k => ({ Key: k })) },
    }));
  }

  async uploadFile(prefix, id, buffer, mimetype, originalname) {
    this.ensureClient();
    const ext = path.extname(originalname) || '.jpg';
    const key = `${prefix}/${id}/${randomUUID()}${ext}`;

    await this.client.send(new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      Body: buffer,
      ContentType: mimetype,
    }));

    return { url: `${this.publicUrl}/${key}`, key };
  }

  keyFromUrl(url) {
    if (!url) return null;
    this.ensureClient();
    return url.startsWith(this.publicUrl + '/') ? url.slice(this.publicUrl.length + 1) : null;
  }
}

module.exports = new R2Service();
