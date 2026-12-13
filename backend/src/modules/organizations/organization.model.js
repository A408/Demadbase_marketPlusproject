import mongoose from 'mongoose';

const organizationSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 160 },
  slug: { type: String, required: true, trim: true, lowercase: true, maxlength: 80 },
  status: { type: String, enum: ['Active', 'Suspended'], default: 'Active', index: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true }
}, { timestamps: true, versionKey: false });

organizationSchema.index({ slug: 1 }, { unique: true });
export const Organization = mongoose.model('Organization', organizationSchema);
