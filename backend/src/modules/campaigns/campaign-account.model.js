import mongoose from 'mongoose';

const campaignAccountSchema = new mongoose.Schema({
  campaignId: { type: mongoose.Schema.Types.ObjectId, ref: 'Campaign', required: true, index: true },
  companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
  status: { type: String, enum: ['Targeted', 'Engaged', 'Responded', 'Converted', 'Suppressed'], default: 'Targeted' },
  addedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  lastActivityAt: { type: Date, default: null },
  convertedAt: { type: Date, default: null },
  attributedRevenue: { type: Number, min: 0, default: 0 },
  result: { type: String, trim: true, maxlength: 500, default: '' }
}, { timestamps: true, versionKey: false });

campaignAccountSchema.index({ campaignId: 1, companyId: 1 }, { unique: true });
export const CampaignAccount = mongoose.model('CampaignAccount', campaignAccountSchema);
