import { z } from 'zod';
import { USER_ROLES } from './user.model.js';
export const updateUserSchema=z.object({
 name:z.string().trim().min(2).max(100).optional(),
 role:z.enum(USER_ROLES).optional(),
 active:z.boolean().optional(),
 managerId:z.string().regex(/^[a-f\d]{24}$/i).nullable().optional()
});
