import mongoose from 'mongoose';

const RESUME_PAYMENT_ORDER_STATUSES = ['PENDING', 'SUCCESS', 'FAILED', 'REFUNDED'];

const resumePaymentOrderSchema = new mongoose.Schema(
  {
    orderId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    resumeRequestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ResumeRequest',
      required: true,
      index: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    status: {
      type: String,
      enum: RESUME_PAYMENT_ORDER_STATUSES,
      default: 'PENDING',
      index: true,
    },
    customerName: {
      type: String,
      trim: true,
      required: true,
    },
    customerMobile: {
      type: String,
      trim: true,
      required: true,
      index: true,
    },
    paymentMethod: {
      type: String,
      default: null,
    },
    transactionId: {
      type: String,
      default: null,
      index: true,
    },
    bankStatus: {
      type: String,
      default: null,
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
  }
);

resumePaymentOrderSchema.index({ resumeRequestId: 1, createdAt: -1 });
resumePaymentOrderSchema.index({ customerMobile: 1, createdAt: -1 });

const ResumePaymentOrder = mongoose.model('ResumePaymentOrder', resumePaymentOrderSchema);

export { RESUME_PAYMENT_ORDER_STATUSES };
export default ResumePaymentOrder;
