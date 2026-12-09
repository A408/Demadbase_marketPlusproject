import { z } from 'zod';
const objectId = z.string().regex(/^[a-f\d]{24}$/i);

export const createTaskSchema = z.object({
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(3000).optional(),
  assignedTo: objectId.optional(),
  companyId: objectId.optional().nullable(),
  leadId: objectId.optional().nullable(),
  dueAt: z.string().datetime()
});
export const updateTaskSchema = z.object({
  assignedTo: objectId.optional(),
  title: z.string().trim().min(2).max(160).optional(),
  description: z.string().trim().max(3000).optional(),
  dueAt: z.string().datetime().optional(),
  status: z.enum(['Pending', 'In Progress', 'Completed']).optional()
});
