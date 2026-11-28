import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IInvoiceItem {
  product: Types.ObjectId;
  productName: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  gstPercentage: number;
  gstAmount: number;
  lineTotal: number;
}

export interface IInvoice extends Document {
  invoiceNumber: string;
  sale: Types.ObjectId;
  customer?: Types.ObjectId;
  customerSnapshot: {
    name: string;
    email: string;
    phone: string;
    address: string;
    gstin: string;
  };
  businessSnapshot: {
    name: string;
    address: string;
    phone: string;
    gstin: string;
  };
  items: IInvoiceItem[];
  subtotal: number;
  gstTotal: number;
  discount: number;
  totalAmount: number;
  paymentMethod: 'cash' | 'upi';
  paymentReference: string;
  paymentStatus: 'paid' | 'refunded';
  issuedBy: Types.ObjectId;
  issuedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const invoiceSchema = new Schema<IInvoice>(
  {
    invoiceNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    sale: {
      type: Schema.Types.ObjectId,
      ref: 'Sale',
      required: true,
      unique: true,
    },
    customer: {
      type: Schema.Types.ObjectId,
      ref: 'Customer',
      default: null,
    },
    customerSnapshot: {
      name: { type: String, default: 'Walk-in Customer' },
      email: { type: String, default: '' },
      phone: { type: String, default: '' },
      address: { type: String, default: '' },
      gstin: { type: String, default: '' },
    },
    businessSnapshot: {
      name: { type: String, default: 'SmartStock Retail Enterprise' },
      address: { type: String, default: '' },
      phone: { type: String, default: '' },
      gstin: { type: String, default: '' },
    },
    items: [
      {
        product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
        productName: { type: String, required: true },
        sku: { type: String, required: true },
        quantity: { type: Number, required: true },
        unitPrice: { type: Number, required: true },
        gstPercentage: { type: Number, required: true },
        gstAmount: { type: Number, required: true },
        lineTotal: { type: Number, required: true },
      },
    ],
    subtotal: { type: Number, required: true, min: 0 },
    gstTotal: { type: Number, required: true, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    paymentMethod: {
      type: String,
      enum: ['cash', 'upi'],
      required: true,
    },
    paymentReference: { type: String, default: '' },
    paymentStatus: {
      type: String,
      enum: ['paid', 'refunded'],
      default: 'paid',
    },
    issuedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    issuedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

invoiceSchema.index({ issuedAt: -1 });
invoiceSchema.index({ customer: 1, issuedAt: -1 });
invoiceSchema.index({ issuedBy: 1, issuedAt: -1 });

export const Invoice = mongoose.model<IInvoice>('Invoice', invoiceSchema);
