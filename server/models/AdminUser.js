const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const ROLES = ['ADMIN', 'SUPER_ADMIN'];
const MAX_LOGIN_ATTEMPTS = 5;
const LOCK_TIME = 15 * 60 * 1000;

const adminUserSchema = new mongoose.Schema({
  name: {
    type: String,
    trim: true,
    default: '',
  },
  email: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    lowercase: true,
    maxlength: 100,
  },
  passwordHash: {
    type: String,
    required: true,
  },
  role: {
    type: String,
    enum: ROLES,
    default: 'ADMIN',
  },
  refreshToken: {
    type: String,
    default: null,
  },
  attempts: {
    type: Number,
    default: 0,
    min: 0,
  },
  lockUntil: {
    type: Date,
    default: null,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
});

adminUserSchema.virtual('isLocked').get(function () {
  return !!(this.lockUntil && this.lockUntil > new Date());
});

adminUserSchema.virtual('remainingLockTime').get(function () {
  if (!this.lockUntil || this.lockUntil <= new Date()) return 0;
  return Math.ceil((this.lockUntil - new Date()) / 1000);
});

adminUserSchema.pre('save', function (next) {
  this.updatedAt = new Date();
  next();
});

adminUserSchema.methods.comparePassword = async function (password) {
  return bcrypt.compare(password, this.passwordHash);
};

adminUserSchema.methods.toJSON = function () {
  const obj = this.toObject();
  delete obj.passwordHash;
  delete obj.refreshToken;
  delete obj.attempts;
  delete obj.lockUntil;
  delete obj.__v;
  return obj;
};

adminUserSchema.methods.incrementLoginAttempts = async function () {
  this.attempts += 1;
  if (this.attempts >= MAX_LOGIN_ATTEMPTS) {
    this.lockUntil = new Date(Date.now() + LOCK_TIME);
  }
  await this.save();
};

adminUserSchema.methods.resetLoginAttempts = async function () {
  this.attempts = 0;
  this.lockUntil = null;
  await this.save();
};

adminUserSchema.statics.hashPassword = async function (password) {
  return bcrypt.hash(password, 12);
};

module.exports = mongoose.model('AdminUser', adminUserSchema);
module.exports.ROLES = ROLES;
module.exports.MAX_LOGIN_ATTEMPTS = MAX_LOGIN_ATTEMPTS;
module.exports.LOCK_TIME = LOCK_TIME;
