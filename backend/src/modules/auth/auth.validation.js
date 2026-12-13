import { z } from 'zod';
import { USER_ROLES } from '../users/user.model.js';

const normalizedEmail = z.string().trim().email().max(254).transform((value) => value.toLowerCase());
const strongRegistrationPassword = z.string().min(8).max(128).refine((password) => {
  const groups = [
    /[A-Z]/.test(password) && /[a-z]/.test(password),
    /\d/.test(password),
    /[^A-Za-z0-9]/.test(password)
  ];
  return groups.filter(Boolean).length >= 2;
}, {
  message: 'Use at least 8 characters and include at least two of: mixed-case letters, a number, or a special character.'
});

export const loginSchema = z.object({
  email: normalizedEmail,
  password: z.string().min(8).max(128),
  rememberMe: z.boolean().optional().default(false)
});

export const createUserSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: normalizedEmail,
  password: z.string().min(8).max(128),
  role: z.enum(USER_ROLES),
  managerId: z.string().regex(/^[a-f\d]{24}$/i).optional()
});

export const requestAccessSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: normalizedEmail,
  password: strongRegistrationPassword
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(8).max(128),
  newPassword: z.string().min(8).max(128)
}).refine((value) => value.currentPassword !== value.newPassword, {
  message: 'New password must be different from the current password',
  path: ['newPassword']
});

export const forgotPasswordSchema = z.object({ email: normalizedEmail });
export const resetPasswordSchema = z.object({
  token: z.string().min(40).max(200),
  newPassword: z.string().min(8).max(128)
});
