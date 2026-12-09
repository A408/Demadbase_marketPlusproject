import { z } from 'zod';
export const createTaskSchema=z.object({
  title:z.string().trim().min(2).max(160),
  description:z.string().trim().max(3000).optional(),
  assignedTo:z.string().regex(/^[a-f\d]{24}$/i).optional(),
  companyId:z.string().regex(/^[a-f\d]{24}$/i).optional().nullable(),
  leadId:z.string().regex(/^[a-f\d]{24}$/i).optional().nullable(),
  dueAt:z.string().datetime()
});
export const updateTaskSchema=z.object({
  assignedTo:z.string().regex(/^[a-f\\d]{24}$/i).optional(),
  title:z.string().trim().min(2).max(160).optional(),
  description:z.string().trim().max(3000).optional(),
  dueAt:z.string().datetime().optional(),
  status:z.enum(['Pending','In Progress','Completed']).optional()
});
