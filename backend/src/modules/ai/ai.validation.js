import { z } from 'zod';

export const askCopilotSchema = z.object({
  body: z.object({
    question: z.string().trim().min(3).max(2000),
    periodDays: z.coerce.number().int().refine((value) => [7, 30, 90].includes(value)).optional().default(30)
  })
});
