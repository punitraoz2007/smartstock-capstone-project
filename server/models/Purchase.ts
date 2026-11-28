import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IPurchaseItem {
  product: Types.ObjectId;
  productName: string;
  sku: string;
  quantity: number;
  unitCost: number;
  gstPercentage: number;
  gstAmount: number;
  totalCost: number;
}

export interface IPurchase extends Document {
  purchaseNumber: string;
  supplier: Types.ObjectId;
  items: IPurchaseItem[];
  subtotal: number;
  gstTotal: number;
  totalAmount: number;
  status: 'received' | 'cancelled';
  notes: string;
  purchasedBy: Types.ObjectId;
  purchaseDate: Date;
  createdAt: Date;
  updatedAt: Date;
}

const purchaseItemSchema = new Schema<IPurchaseItem>(
  {
    product: {
      type: Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    productName: { type: String, required: true },
    sku: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
    unitCost: { type: Number, required: true, min: 0 },
    gstPercentage: { type: Number, required: true, min: 0, max: 100 },
    gstAmount: { type: Number, required: true, min: 0 },
    totalCost: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const purchaseSchema = new Schema<IPurchase>(
  {
    purchaseNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    supplier: {
      type: Schema.Types.ObjectId,
      ref: 'Supplier',
      required: [true, 'Supplier is required'],
    },
    items: {
      type: [purchaseItemSchema],
      validate: {
        validator: (v: IPurchaseItem[]) => Array.isArray(v) && v.length > 0,
        message: 'Purchase must contain at least one item',
      },
    },
    subtotal: { type: Number, required: true, min: 0 },
    gstTotal: { type: Number, required: true, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ['received', 'cancelled'],
      default: 'received',
    },
    notes: { type: String, trim: true, default: '' },
    purchasedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    purchaseDate: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

purchaseSchema.index({ purchaseDate: -1 });
purchaseSchema.index({ supplier: 1 });

export const Purchase = mongoose.model<IPurchase>('Purchase', purchaseSchema);
