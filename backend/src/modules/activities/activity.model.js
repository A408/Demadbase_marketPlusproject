import mongoose from 'mongoose';

const activitySchema = new mongoose.Schema({
  companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
  contactId: { type: mongoose.Schema.Types.ObjectId, ref: 'Contact', default: null, index: true },
  siteDomain: { type: String, trim: true, lowercase: true, maxlength: 253, default: '' },
  visitorId: { type: String, required: true, maxlength: 80, index: true },
  sessionId: { type: String, required: true, maxlength: 80, index: true },
  eventType: { type: String, enum: ['homepage','product','pricing','brochure','contact','repeat_visit'], required: true },
  pagePath: { type: String, maxlength: 300, default: '/' },
  points: { type: Number, min: 0, max: 30, required: true },
  idempotencyKey: { type: String, required: true, unique: true },
  occurredAt: { type: Date, default: Date.now }
}, { timestamps: true, versionKey: false });

activitySchema.index({ companyId: 1, occurredAt: -1 });
activitySchema.index({ companyId: 1, contactId: 1, visitorId: 1, sessionId: 1 });
activitySchema.index({ occurredAt: 1 }, { expireAfterSeconds: 31536000 });

export const Activity = mongoose.model('Activity', activitySchema);
