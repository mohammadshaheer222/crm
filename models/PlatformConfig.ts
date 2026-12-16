import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IPlatformConfig extends Document {
  key: string;
  googleClientId?: string;
  googleClientSecret?: string;
  googleRedirectUri?: string;
  updatedBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

const PlatformConfigSchema = new Schema<IPlatformConfig>(
  {
    key: { type: String, required: true, unique: true, default: 'default' },
    googleClientId: { type: String, trim: true },
    googleClientSecret: { type: String, trim: true },
    googleRedirectUri: { type: String, trim: true },
    updatedBy: { type: String },
  },
  { timestamps: true }
);

const PlatformConfig: Model<IPlatformConfig> =
  mongoose.models.PlatformConfig ||
  mongoose.model<IPlatformConfig>('PlatformConfig', PlatformConfigSchema);

export default PlatformConfig;
