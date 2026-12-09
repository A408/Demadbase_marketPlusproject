import { z } from 'zod';
export const contactSchema = z.object({
  companyId: z.string().regex(/^[a-f\d]{24}$/i),
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().max(80).optional(),
  title: z.string().trim().max(120).optional(),
  email: z.string().trim().email().max(254).transform(v=>v.toLowerCase()).optional().or(z.literal('')),
  phone: z.string().trim().max(30).optional(),
  consent: z.boolean().optional(),
  source: z.enum(['Website','Referral','Event','Manual','Other']).optional()
});
export const updateContactSchema = contactSchema.omit({companyId:true}).partial();
