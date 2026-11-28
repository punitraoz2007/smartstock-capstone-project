import mongoose, { Document, Schema, Types } from 'mongoose';

export type StockTransactionType =
  | 'purchase'
  | 'sale'
  | 'adjustment_in'
  | 'adjustment_out'
  | 'initial';

export interface IStockTransaction extends Document {
  product: Types.ObjectId;
  type: StockTransactionType;
  quantityChange: number;
  previousStock: number;
  newStock: number;
  referenceModel: 'Purchase' | 'Sale' | 'Manual';
  referenceId?: Types.ObjectId;
  referenceNumber: string;
  reason: string;
  performedBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const stockTransactionSchema = new Schema<IStockTransaction>(
  {
    product: {
      type: Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    type: {
      type: String,
      enum: ['purchase', 'sale', 'adjustment_in', 'adjustment_out', 'initial'],
      required: true,
    },
    quantityChange: {
      type: Number,
      required: true,
    },
    previousStock: {
      type: Number,
      required: true,
      min: 0,
    },
    newStock: {
      type: Number,
      required: true,
      min: 0,
    },
    referenceModel: {
      type: String,
      enum: ['Purchase', 'Sale', 'Manual'],
      default: 'Manual',
    },
    referenceId: {
      type: Schema.Types.ObjectId,
      default: null,
    },
    referenceNumber: {
      type: String,
      trim: true,
      default: '',
    },
    reason: {
      type: String,
      trim: true,
      default: '',
    },
    performedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

stockTransactionSchema.index({ product: 1, createdAt: -1 });
stockTransactionSchema.index({ createdAt: -1 });
stockTransactionSchema.index({ type: 1 });

export const StockTransaction = mongoose.model<IStockTransaction>(
  'StockTransaction',
  stockTransactionSchema
);
