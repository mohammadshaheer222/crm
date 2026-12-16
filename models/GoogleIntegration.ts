import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IGoogleIntegration extends Document {
  userId: string;
  tenantId: string;
  googleEmail: string;
  calendarId: string;
  calendarName: string;
  accessToken: string;
  refreshToken: string;
  tokenExpiry: Date;
  syncEnabled: boolean;
  syncScope: 'studio' | 'own';
  lastSyncedAt?: Date;
  lastError?: string;
  createdAt: Date;
  updatedAt: Date;
}

const GoogleIntegrationSchema = new Schema<IGoogleIntegration>(
  {
    userId: { type: String, required: true, unique: true, index: true },
    tenantId: { type: String, required: true, index: true },
    googleEmail: { type: String, required: true, trim: true },
    calendarId: { type: String, default: 'primary', trim: true },
    calendarName: { type: String, default: 'Primary Calendar', trim: true },
    accessToken: { type: String, required: true },
    refreshToken: { type: String, required: true },
    tokenExpiry: { type: Date, required: true },
    syncEnabled: { type: Boolean, default: true },
    syncScope: { type: String, enum: ['studio', 'own'], default: 'studio' },
    lastSyncedAt: { type: Date },
    lastError: { type: String },
  },
  { timestamps: true }
);

const GoogleIntegration: Model<IGoogleIntegration> =
  mongoose.models.GoogleIntegration ||
  mongoose.model<IGoogleIntegration>('GoogleIntegration', GoogleIntegrationSchema);

export default GoogleIntegration;
