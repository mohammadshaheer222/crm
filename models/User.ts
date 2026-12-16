import mongoose, { Schema, Document, Model } from 'mongoose';
import bcrypt from 'bcryptjs';

export interface IUserSubscription {
  plan: 'free_trial' | 'pro' | 'unlimited' | 'expired';
  status: 'active' | 'expired' | 'suspended';
  startDate?: Date;
  expiresAt?: Date | null;
  trialDays?: number;
}

export interface IUser extends Document {
  name: string;
  email: string;
  passwordHash: string;
  plainPassword?: string;
  avatarUrl?: string;
  role: 'superadmin' | 'admin' | 'staff';
  isActive: boolean;
  studioName?: string;
  specialty?: string;
  phone?: string;
  city?: string;
  parentAdminId?: mongoose.Types.ObjectId;
  subscription?: IUserSubscription;
  allowedNavItems?: string[];
  googleCalendarEnabled?: boolean;
  createdAt: Date;
  updatedAt: Date;
  comparePassword(password: string): Promise<boolean>;
}

const SubscriptionSchema = new Schema<IUserSubscription>(
  {
    plan: {
      type: String,
      enum: ['free_trial', 'pro', 'unlimited', 'expired'],
      default: 'free_trial',
    },
    status: {
      type: String,
      enum: ['active', 'expired', 'suspended'],
      default: 'active',
    },
    startDate: { type: Date, default: Date.now },
    expiresAt: { type: Date, default: null },
    trialDays: { type: Number, default: 30 },
  },
  { _id: false }
);

const UserSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: { type: String, required: true },
    plainPassword: { type: String },
    avatarUrl: { type: String },
    role: {
      type: String,
      enum: ['superadmin', 'admin', 'staff'],
      default: 'staff',
    },
    isActive: { type: Boolean, default: true },
    studioName: { type: String, trim: true },
    specialty: { type: String, trim: true },
    phone: { type: String, trim: true },
    city: { type: String, trim: true },
    parentAdminId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    subscription: { type: SubscriptionSchema, default: undefined },
    allowedNavItems: { type: [String], default: undefined },
    googleCalendarEnabled: { type: Boolean, default: true },
  },
  { timestamps: true }
);

UserSchema.methods.comparePassword = async function (
  password: string
): Promise<boolean> {
  return bcrypt.compare(password, this.passwordHash);
};

UserSchema.index({ email: 1 });
UserSchema.index({ role: 1 });
UserSchema.index({ parentAdminId: 1 });

if (
  mongoose.models.User &&
  (!mongoose.models.User.schema.path('subscription') ||
    !mongoose.models.User.schema.path('plainPassword') ||
    !mongoose.models.User.schema.path('avatarUrl') ||
    !mongoose.models.User.schema.path('googleCalendarEnabled'))
) {
  delete mongoose.models.User;
}

const User: Model<IUser> =
  mongoose.models.User || mongoose.model<IUser>('User', UserSchema);
export default User;

