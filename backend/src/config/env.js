import 'dotenv/config';
import { z } from 'zod';

const DEVELOPMENT_JWT_SECRET = 'development-only-secret-change-before-production-123';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGODB_URI: z.string().min(1).default('mongodb://127.0.0.1:27017/marketpulse'),
  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must contain at least 32 characters').default(DEVELOPMENT_JWT_SECRET),
  CORS_ORIGINS: z.string().default('http://localhost:5173,http://localhost:5174'),
  DEMO_COMPANY_ID: z.string().optional(),
  // OpenAI-compatible provider settings. The key is optional so the app can boot
  // without AI; the Copilot endpoint returns a truthful 503 until configured.
  AI_BASE_URL: z.string().url().default('https://ai-gateway.vercel.sh/v1'),
  AI_API_KEY: z.string().trim().optional(),
  // Backward compatibility for deployments that used the previous Vercel AI Gateway setup.
  AI_GATEWAY_API_KEY: z.string().trim().optional(),
  AI_MODEL: z.string().trim().min(1).default('openai/gpt-5.4-mini')
});

export function productionConfigErrors(parsed, source = process.env) {
  if (parsed.NODE_ENV !== 'production') return [];

  const errors = [];
  for (const key of ['MONGODB_URI', 'JWT_ACCESS_SECRET', 'CORS_ORIGINS']) {
    if (!source[key]?.trim()) errors.push(`${key} must be explicitly configured in production.`);
  }

  if (parsed.JWT_ACCESS_SECRET === DEVELOPMENT_JWT_SECRET) {
    errors.push('JWT_ACCESS_SECRET must not use the development fallback in production.');
  }

  if (/localhost|127\.0\.0\.1/.test(parsed.MONGODB_URI)) {
    errors.push('MONGODB_URI must point to a managed or network-reachable production database, not loopback.');
  }

  const origins = parsed.CORS_ORIGINS.split(',').map((origin) => origin.trim()).filter(Boolean);
  if (!origins.length || origins.some((origin) => {
    try {
      const parsedOrigin = new URL(origin);
      return parsedOrigin.protocol !== 'https:' || parsedOrigin.origin !== origin;
    } catch {
      return true;
    }
  })) {
    errors.push('CORS_ORIGINS must contain exact HTTPS origins only (no wildcard, path or trailing slash).');
  }

  return errors;
}

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const productionErrors = productionConfigErrors(parsed.data, process.env);
if (productionErrors.length) {
  console.error('Invalid production environment configuration:', productionErrors);
  process.exit(1);
}

export const env = {
  ...parsed.data,
  corsOrigins: parsed.data.CORS_ORIGINS.split(',').map((origin) => origin.trim()).filter(Boolean)
};
