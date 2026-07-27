const mongoose = require('mongoose');

const ORDER_STATUSES = ['PENDING', 'CONFIRMED', 'PREPARING', 'COMPLETED', 'CANCELLED'];

const orderSchema = new mongoose.Schema({
  customerName: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100,
  },
  phoneNumber: {
    type: String,
    required: true,
    trim: true,
    maxlength: 20,
  },
  deliveryAddress: {
    type: String,
    required: true,
    trim: true,
    maxlength: 500,
  },
  city: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100,
  },
  area: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100,
  },
  notes: {
    type: String,
    trim: true,
    default: '',
    maxlength: 1000,
  },
  status: {
    type: String,
    enum: ORDER_STATUSES,
    default: 'PENDING',
  },
  totalAmount: {
    type: Number,
    required: true,
    min: 0,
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

orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ phoneNumber: 1 });
orderSchema.index({ createdAt: -1 });

orderSchema.pre('save', function (next) {
  this.updatedAt = new Date();
  next();
});

module.exports = mongoose.model('Order', orderSchema);
module.exports.ORDER_STATUSES = ORDER_STATUSES;
