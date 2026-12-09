import { z } from 'zod';

const objectId = z.string().regex(/^[a-f\d]{24}$/i);

export const createLeadSchema = z.object({
  companyId: objectId,
  contactId: objectId.optional(),
  ownerId: objectId.optional(),
  source: z.enum(['Website','Referral','Event','Outbound','Manual','Other']).optional(),
  estimatedValue: z.number().min(0).max(100000000000).optional(),
  notes: z.string().max(5000).optional()
});
export const updateLeadSchema = z.object({
  ownerId: objectId.optional(),
  contactId: objectId.nullable().optional(),
  estimatedValue: z.number().min(0).max(100000000000).optional(),
  notes: z.string().max(5000).optional(),
  lostReason: z.string().max(500).optional()
});
export const updateLeadStatusSchema = z.object({
  status: z.enum(['New','Contacted','Qualified','Proposal','Negotiation','Converted','Lost']),
  lostReason: z.string().max(500).optional()
});
