import mongoose from 'mongoose';

const contactSchema = new mongoose.Schema({
  companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
  firstName: { type: String, required: true, trim: true, maxlength: 80 },
  lastName: { type: String, trim: true, maxlength: 80, default: '' },
  title: { type: String, trim: true, maxlength: 120, default: '' },
  email: { type: String, trim: true, lowercase: true, maxlength: 254 },
  phone: { type: String, trim: true, maxlength: 30 },
  consent: { type: Boolean, default: false },
  source: { type: String, enum: ['Website','Referral','Event','Manual','Other'], default: 'Manual' }
}, { timestamps: true, versionKey: false });

contactSchema.index({ companyId: 1, email: 1 }, { sparse: true });
export const Contact = mongoose.model('Contact', contactSchema);
