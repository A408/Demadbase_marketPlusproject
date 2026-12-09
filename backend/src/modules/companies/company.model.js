import mongoose from 'mongoose';

const companySchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 160 },
  domain: { type: String, trim: true, lowercase: true, sparse: true, unique: true },
  industry: { type: String, trim: true, maxlength: 100, default: 'Other' },
  employeeRange: { type: String, enum: ['1-10','11-50','51-200','201-500','501-1000','1000+','Unknown'], default: 'Unknown' },
  website: { type: String, trim: true, maxlength: 300 },
  location: { type: String, trim: true, maxlength: 160 },
  ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  intentScore: { type: Number, min: 0, max: 100, default: 0 },
  intentBand: { type: String, enum: ['Low','Medium','High'], default: 'Low' },
  lifecycle: { type: String, enum: ['Prospect','Customer','Partner','Inactive'], default: 'Prospect', index: true }
}, { timestamps: true, versionKey: false });

companySchema.index({ name: 'text', domain: 'text' });
export const Company = mongoose.model('Company', companySchema);
