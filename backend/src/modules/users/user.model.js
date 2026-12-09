import mongoose from 'mongoose';

export const USER_ROLES = ['Admin', 'Sales Manager', 'Sales Representative', 'Marketing Manager'];

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: USER_ROLES, required: true, default: 'Sales Representative' },
  active: { type: Boolean, default: true, index: true },
  managerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
}, { timestamps: true, versionKey: false });

export const User = mongoose.model('User', userSchema);
