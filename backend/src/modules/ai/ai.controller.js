import { env } from '../../config/env.js';
import { buildBusinessContext, buildAssistantSystemPrompt } from './ai.service.js';
import { askCopilotSchema } from './ai.validation.js';

const GATEWAY_URL = 'https://ai-gateway.vercel.sh/v1/chat/completions';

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

    if (!env.AI_GATEWAY_API_KEY) {
      return res.status(503).json({
        error: {
          code: 'AI_NOT_CONFIGURED',
          message: 'MarketPulse AI is not configured yet. Add AI_GATEWAY_API_KEY to the backend environment.'
        }
      });
    }

    const { question, periodDays } = parsed.data.body;
    const data = await buildBusinessContext(req.user, periodDays);
    const response = await fetch(GATEWAY_URL, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${env.AI_GATEWAY_API_KEY}`,
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        model: env.AI_MODEL,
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
      console.error('MarketPulse AI Gateway request failed with status:', response.status);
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
        model: payload.model || env.AI_MODEL,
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
