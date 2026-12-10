import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IRequirement extends Document {
  name: string;
  order: number;
  isDefault: boolean;
  tenantId?: string;
  createdAt: Date;
  updatedAt: Date;
}

const RequirementSchema = new Schema<IRequirement>(
  {
    name: { type: String, required: true, trim: true },
    order: { type: Number, default: 0 },
    isDefault: { type: Boolean, default: false },
    tenantId: { type: String, index: true },
  },
  { timestamps: true }
);

RequirementSchema.index({ order: 1 });
RequirementSchema.index({ tenantId: 1, name: 1 }, { unique: true });

if (mongoose.models.Requirement && !mongoose.models.Requirement.schema.path('tenantId')) {
  delete mongoose.models.Requirement;
}

const Requirement: Model<IRequirement> =
  mongoose.models.Requirement ||
  mongoose.model<IRequirement>('Requirement', RequirementSchema);

export default Requirement;
