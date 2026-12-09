import { z } from 'zod';

const optionalText = (max) => z.string().trim().max(max).optional().or(z.literal(''));
export const createCompanySchema = z.object({
  name: z.string().trim().min(2).max(160),
  domain: optionalText(253).transform((v) => v ? v.toLowerCase().replace(/^https?:\/\//,'').replace(/^www\./,'').split('/')[0] : undefined),
  industry: optionalText(100),
  employeeRange: z.enum(['1-10','11-50','51-200','201-500','501-1000','1000+','Unknown']).optional(),
  website: optionalText(300),
  location: optionalText(160),
  lifecycle: z.enum(['Prospect','Customer','Partner','Inactive']).optional(),
  ownerId: z.string().regex(/^[a-f\d]{24}$/i).optional()
});
export const updateCompanySchema = createCompanySchema.partial();
