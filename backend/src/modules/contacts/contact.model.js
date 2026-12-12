import mongoose from 'mongoose';

const contactSchema = new mongoose.Schema({
  companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
  firstName: { type: String, required: true, trim: true, maxlength: 80 },
  lastName: { type: String, trim: true, maxlength: 80, default: '' },
  title: { type: String, trim: true, maxlength: 120, default: '' },
  email: { type: String, trim: true, lowercase: true, maxlength: 254 },
  phone: { type: String, trim: true, maxlength: 30 },
  consent: { type: Boolean, default: false },
  source: { type: String, enum: ['Website','Referral','Event','Manual','Other'], default: 'Manual' },
  // Only a SHA-256 hash is persisted. The raw bearer token is returned once at creation.
  trackingTokenHash: { type: String, select: false },
  trackingTokenCreatedAt: { type: Date, default: null },
  trackingTokenRevokedAt: { type: Date, default: null }
}, { timestamps: true, versionKey: false });

contactSchema.index({ companyId: 1, email: 1 }, { sparse: true });
contactSchema.index({ trackingTokenHash: 1 }, { unique: true, sparse: true });
export const Contact = mongoose.model('Contact', contactSchema);
