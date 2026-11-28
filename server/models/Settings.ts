import mongoose, { Document, Schema } from 'mongoose';

export interface ISettings extends Document {
  key: string;
  businessName: string;
  businessAddress: string;
  businessPhone: string;
  businessGstin: string;
  currencySymbol: string;
  createdAt: Date;
  updatedAt: Date;
}

const settingsSchema = new Schema<ISettings>(
  {
    key: {
      type: String,
      default: 'primary',
      unique: true,
    },
    businessName: {
      type: String,
      trim: true,
      default: 'SmartStock Retail Enterprise',
    },
    businessAddress: {
      type: String,
      trim: true,
      default: '240 Commerce Park, Bengaluru 560001',
    },
    businessPhone: {
      type: String,
      trim: true,
      default: '+91 80 4120 9900',
    },
    businessGstin: {
      type: String,
      trim: true,
      uppercase: true,
      default: '29AABCS1429B1Z5',
    },
    currencySymbol: {
      type: String,
      default: '₹',
    },
  },
  {
    timestamps: true,
  }
);

export const Settings = mongoose.model<ISettings>('Settings', settingsSchema);
