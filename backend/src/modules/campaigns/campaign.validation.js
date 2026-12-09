import { z } from 'zod';

export const campaignSchema = z.object({
  name: z.string().trim().min(2).max(160),
  description: z.string().trim().max(2000).optional(),
  channel: z.enum(['Email', 'LinkedIn', 'Webinar', 'Event', 'Other']).optional(),
  status: z.enum(['Draft', 'Planned', 'Active', 'Paused', 'Completed']).optional(),
  startAt: z.string().datetime().optional().nullable(),
  endAt: z.string().datetime().optional().nullable(),
  budget: z.number().min(0).max(1000000000).optional(),
  audienceRules: z.object({
    industry: z.string().trim().max(100).optional(),
    intentBand: z.enum(['Low', 'Medium', 'High']).optional(),
    lifecycle: z.enum(['Prospect', 'Customer', 'Partner', 'Inactive']).optional()
  }).optional()
});
export const updateCampaignSchema = campaignSchema.partial();
export const addAccountsSchema = z.object({ companyIds: z.array(z.string().regex(/^[a-f\d]{24}$/i)).min(1).max(200) });
export const updateCampaignAccountSchema = z.object({
  status: z.enum(['Targeted', 'Engaged', 'Responded', 'Converted', 'Suppressed']).optional(),
  attributedRevenue: z.number().min(0).max(100000000000).optional(),
  result: z.string().trim().max(500).optional()
}).refine((value) => Object.keys(value).length > 0, {
  message: 'Provide at least one campaign outcome field'
});
