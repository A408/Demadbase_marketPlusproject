import { z } from 'zod';
import { USER_ROLES } from '../users/user.model.js';

export const loginSchema = z.object({
  email: z.string().email().max(254).transform((value) => value.toLowerCase().trim()),
  password: z.string().min(8).max(128)
});

export const createUserSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().email().max(254).transform((value) => value.toLowerCase().trim()),
  password: z.string().min(12).max(128),
  role: z.enum(USER_ROLES)
});
