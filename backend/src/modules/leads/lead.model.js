import mongoose from 'mongoose';

const statusHistorySchema = new mongoose.Schema({
  status: { type: String, required: true },
  changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  changedAt: { type: Date, default: Date.now }
}, { _id:false });

const leadSchema = new mongoose.Schema({
  companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
  contactId: { type: mongoose.Schema.Types.ObjectId, ref: 'Contact', default: null },
  ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  status: { type: String, enum: ['New','Contacted','Qualified','Proposal','Negotiation','Converted','Lost'], default: 'New', index: true },
  source: { type: String, enum: ['Website','Referral','Event','Outbound','Manual','Other'], default: 'Manual' },
  estimatedValue: { type: Number, min: 0, default: 0 },
  notes: { type: String, maxlength: 5000, default: '' },
  lostReason: { type: String, maxlength: 500, default: '' },
  convertedAt: { type: Date, default: null },
  statusHistory: { type: [statusHistorySchema], default: [] }
}, { timestamps:true, versionKey:false });

leadSchema.index({ ownerId:1, status:1, updatedAt:-1 });
export const Lead = mongoose.model('Lead', leadSchema);
