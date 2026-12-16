import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IPlatformConfig extends Document {
  key: string;
  googleCalendarEnabled?: boolean;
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
    googleCalendarEnabled: { type: Boolean, default: true },
    googleClientId: { type: String, trim: true },
    googleClientSecret: { type: String, trim: true },
    googleRedirectUri: { type: String, trim: true },
    updatedBy: { type: String },
  },
  { timestamps: true }
);

if (
  mongoose.models.PlatformConfig &&
  !mongoose.models.PlatformConfig.schema.path('googleCalendarEnabled')
) {
  delete mongoose.models.PlatformConfig;
}

const PlatformConfig: Model<IPlatformConfig> =
  mongoose.models.PlatformConfig ||
  mongoose.model<IPlatformConfig>('PlatformConfig', PlatformConfigSchema);

export default PlatformConfig;
