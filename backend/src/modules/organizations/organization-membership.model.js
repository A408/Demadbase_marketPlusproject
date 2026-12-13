import mongoose from 'mongoose';
import { USER_ROLES } from '../users/user.model.js';

const membershipSchema = new mongoose.Schema({
  organizationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  role: { type: String, enum: USER_ROLES, required: true, default: 'Sales Representative' },
  status: { type: String, enum: ['Active', 'Suspended', 'Removed'], default: 'Active', index: true },
  managerMembershipId: { type: mongoose.Schema.Types.ObjectId, ref: 'OrganizationMembership', default: null }
}, { timestamps: true, versionKey: false });

membershipSchema.index({ organizationId: 1, userId: 1 }, { unique: true });
membershipSchema.index({ organizationId: 1, status: 1, role: 1 });
membershipSchema.index({ managerMembershipId: 1, status: 1 });
export const OrganizationMembership = mongoose.model('OrganizationMembership', membershipSchema);
