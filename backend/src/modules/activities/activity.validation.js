import { z } from 'zod';

export const trackingEventSchema = z.object({
  consent: z.literal(true),
  trackingToken: z.string().min(32).max(128).optional(),
  visitorId: z.string().uuid(),
  sessionId: z.string().uuid(),
  eventType: z.enum(['homepage','product','pricing','brochure','contact']),
  pagePath: z.string().trim().max(300).optional().default('/'),
  siteDomain: z.string().trim().toLowerCase().max(253).optional()
});
