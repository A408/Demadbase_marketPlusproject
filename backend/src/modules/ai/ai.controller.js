import { env } from '../../config/env.js';
import { buildBusinessContext, buildAssistantSystemPrompt } from './ai.service.js';
import { askCopilotSchema } from './ai.validation.js';

const LEGACY_GATEWAY_BASE_URL = 'https://ai-gateway.vercel.sh/v1';

function getProviderConfig() {
  // Prefer the explicitly configured OpenAI-compatible provider key. The
  // legacy Gateway key is only a fallback for older deployments.
  const useLegacyGatewayKey = !env.AI_API_KEY && Boolean(env.AI_GATEWAY_API_KEY);
  const apiKey = env.AI_API_KEY || env.AI_GATEWAY_API_KEY;
  const baseUrl = useLegacyGatewayKey ? LEGACY_GATEWAY_BASE_URL : env.AI_BASE_URL;
  const configuredModel = env.AI_MODEL;
  const model = baseUrl === LEGACY_GATEWAY_BASE_URL && !configuredModel.includes('/')
    ? `openai/${configuredModel}`
    : configuredModel;

  return { apiKey, baseUrl, model, useLegacyGatewayKey };
}

export async function askCopilot(req, res, next) {
  try {
    const parsed = askCopilotSchema.safeParse({ body: req.body });
    if (!parsed.success) {
      return res.status(400).json({
        error: {
          code: 'INVALID_AI_REQUEST',
          message: parsed.error.issues[0]?.message || 'Enter a valid question and reporting period.'
        }
      });
    }

    const { apiKey, baseUrl, model } = getProviderConfig();
    if (!apiKey) {
      return res.status(503).json({
        error: {
          code: 'AI_NOT_CONFIGURED',
          message: 'AI assistant temporarily unavailable. Configure AI_API_KEY or AI_GATEWAY_API_KEY in the backend environment to enable MarketPulse Copilot.'
        }
      });
    }

    const endpoint = `${baseUrl.replace(/\\/+$/, '')}/chat/completions`;
    const { question, periodDays } = parsed.data.body;
    const data = await buildBusinessContext(req.user, periodDays);
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${apiKey}`,
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: buildAssistantSystemPrompt({ userRole: req.user.role, data }) },
          { role: 'user', content: question }
        ],
        temperature: 0.2,
        max_tokens: 700
      }),
      signal: AbortSignal.timeout(25000)
    });

    if (!response.ok) {
      if (response.status === 429) {
        return res.status(503).json({ error: { code: 'AI_RATE_LIMITED', message: 'The AI service is temporarily busy. Please try again shortly.' } });
      }
      // Do not return provider response bodies: they can contain sensitive details.
      console.error('MarketPulse AI provider request failed with status:', response.status);
      return res.status(502).json({ error: { code: 'AI_PROVIDER_ERROR', message: 'The AI service could not complete this request.' } });
    }

    const payload = await response.json();
    const answer = payload.choices?.[0]?.message?.content;
    if (typeof answer !== 'string' || !answer.trim()) {
      return res.status(502).json({ error: { code: 'AI_EMPTY_RESPONSE', message: 'The AI service returned an empty response.' } });
    }

    res.set('Cache-Control', 'no-store');
    return res.json({
      data: {
        answer: answer.trim(),
        model: payload.model || model,
        usage: payload.usage || null,
        context: {
          reportingPeriodDays: periodDays,
          accountCount: data.accounts.total,
          leadCount: data.leads.total
        }
      }
    });
  } catch (error) {
    if (error.name === 'TimeoutError' || error.name === 'AbortError') {
      return res.status(504).json({ error: { code: 'AI_TIMEOUT', message: 'The AI request took too long. Please try again.' } });
    }
    return next(error);
  }
}

export function getCopilotStatus(req, res) {
  const { apiKey, baseUrl, model } = getProviderConfig();
  return res.json({ data: {
    configured: Boolean(apiKey),
    provider: baseUrl === LEGACY_GATEWAY_BASE_URL ? 'Vercel AI Gateway' : 'OpenAI-compatible provider',
    model
  } });
}
