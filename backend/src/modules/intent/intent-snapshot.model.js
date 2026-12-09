import mongoose from 'mongoose';

const signalBreakdownSchema = new mongoose.Schema({
  count: { type: Number, min: 0, default: 0 },
  points: { type: Number, min: 0, default: 0 }
}, { _id: false });

const breakdownSchema = new mongoose.Schema({
  homepage: { type: signalBreakdownSchema, default: () => ({}) },
  product: { type: signalBreakdownSchema, default: () => ({}) },
  pricing: { type: signalBreakdownSchema, default: () => ({}) },
  brochure: { type: signalBreakdownSchema, default: () => ({}) },
  contact: { type: signalBreakdownSchema, default: () => ({}) },
  repeat_visit: { type: signalBreakdownSchema, default: () => ({}) }
}, { _id: false });

const intentSnapshotSchema = new mongoose.Schema({
  companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
  fingerprint: { type: String, required: true, maxlength: 500 },
  score: { type: Number, min: 0, max: 100, required: true },
  band: { type: String, enum: ['Low', 'Medium', 'High'], required: true },
  breakdown: { type: breakdownSchema, required: true }
}, { timestamps: true, versionKey: false });

intentSnapshotSchema.index({ companyId: 1, fingerprint: 1 }, { unique: true });
intentSnapshotSchema.index({ companyId: 1, createdAt: -1 });

export const IntentSnapshot = mongoose.model('IntentSnapshot', intentSnapshotSchema);
