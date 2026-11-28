import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ISaleItem {
  product: Types.ObjectId;
  productName: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  purchasePriceAtSale: number;
  gstPercentage: number;
  gstAmount: number;
  lineTotal: number;
}

export interface ISale extends Document {
  invoiceNumber: string;
  customer?: Types.ObjectId;
  customerName: string;
  customerPhone: string;
  items: ISaleItem[];
  subtotal: number;
  gstTotal: number;
  discount: number;
  totalAmount: number;
  paymentMethod: 'cash' | 'upi';
  paymentReference: string;
  status: 'completed' | 'cancelled';
  soldBy: Types.ObjectId;
  clientRequestId?: string;
  saleDate: Date;
  createdAt: Date;
  updatedAt: Date;
}

const saleItemSchema = new Schema<ISaleItem>(
  {
    product: {
      type: Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    productName: { type: String, required: true },
    sku: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    purchasePriceAtSale: { type: Number, required: true, min: 0, default: 0 },
    gstPercentage: { type: Number, required: true, min: 0, max: 100 },
    gstAmount: { type: Number, required: true, min: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const saleSchema = new Schema<ISale>(
  {
    invoiceNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    customer: {
      type: Schema.Types.ObjectId,
      ref: 'Customer',
      default: null,
    },
    customerName: {
      type: String,
      trim: true,
      default: 'Walk-in Customer',
    },
    customerPhone: {
      type: String,
      trim: true,
      default: '',
    },
    items: {
      type: [saleItemSchema],
      validate: {
        validator: (v: ISaleItem[]) => Array.isArray(v) && v.length > 0,
        message: 'Sale must contain at least one item',
      },
    },
    subtotal: { type: Number, required: true, min: 0 },
    gstTotal: { type: Number, required: true, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    paymentMethod: {
      type: String,
      enum: {
        values: ['cash', 'upi'],
        message: 'Payment method must be cash or upi',
      },
      required: true,
    },
    paymentReference: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: ['completed', 'cancelled'],
      default: 'completed',
    },
    soldBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    clientRequestId: {
      type: String,
      trim: true,
      sparse: true,
      unique: true,
    },
    saleDate: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

saleSchema.index({ saleDate: -1 });
saleSchema.index({ soldBy: 1, saleDate: -1 });
saleSchema.index({ customer: 1, saleDate: -1 });

export const Sale = mongoose.model<ISale>('Sale', saleSchema);
