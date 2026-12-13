import { env } from '../../config/env.js';
import { buildBusinessContext, buildAssistantSystemPrompt, buildAccountIntelligenceContext, buildAccountIntelligencePrompt } from './ai.service.js';
import { askCopilotSchema } from './ai.validation.js';
import { resolveAIProviderConfig } from './ai.provider-config.js';

function sendEvent(res, event, data) {
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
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

    const { apiKey, baseUrl, model } = resolveAIProviderConfig(env);
    if (!apiKey) {
      return res.status(503).json({
        error: {
          code: 'AI_NOT_CONFIGURED',
          message: 'AI assistant temporarily unavailable. Configure AI_API_KEY in the backend environment to enable MarketPulse Copilot.'
        }
      });
    }

    const endpoint = baseUrl.replace(/\/+$/, '') + '/chat/completions';
    const { question, periodDays } = parsed.data.body;
    const data = await buildBusinessContext(req.user, periodDays);
    const upstream = await fetch(endpoint, {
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
        temperature: 1,
        max_completion_tokens: 2048,
        top_p: 1,
        reasoning_effort: 'medium',
        stream: true
      }),
      signal: AbortSignal.timeout(60000)
    });

    if (!upstream.ok) {
      if (upstream.status === 429) {
        return res.status(503).json({ error: { code: 'AI_RATE_LIMITED', message: 'The AI service is temporarily busy. Please try again shortly.' } });
      }
      console.error('MarketPulse AI provider request failed with status:', upstream.status);
      return res.status(502).json({ error: { code: 'AI_PROVIDER_ERROR', message: 'The AI service could not complete this request. Check the Groq API key, model access and account limits.' } });
    }

    if (!upstream.body) {
      return res.status(502).json({ error: { code: 'AI_STREAM_UNAVAILABLE', message: 'The AI service did not provide a response stream.' } });
    }

    res.status(200);
    res.set({
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no'
    });
    res.flushHeaders?.();

    const reader = upstream.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let answer = '';
    let usage = null;
    let providerModel = model;

    const processLine = (line) => {
      if (!line.startsWith('data:')) return;
      const raw = line.slice(5).trim();
      if (!raw || raw === '[DONE]') return;
      try {
        const chunk = JSON.parse(raw);
        if (chunk.model) providerModel = chunk.model;
        if (chunk.usage) usage = chunk.usage;
        const delta = chunk.choices?.[0]?.delta?.content;
        if (typeof delta === 'string' && delta) {
          answer += delta;
          sendEvent(res, 'token', { content: delta });
        }
      } catch {
        // Ignore incomplete or non-JSON provider frames; the next frame remains usable.
      }
    };

    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() || '';
        for (const line of lines) processLine(line);
      }
      buffer += decoder.decode();
      if (buffer.trim()) processLine(buffer.trim());
      sendEvent(res, 'complete', {
        model: providerModel,
        usage,
        context: {
          reportingPeriodDays: periodDays,
          accountCount: data.accounts.total,
          leadCount: data.leads.total
        }
      });
      res.end();
    } catch (streamError) {
      console.error('MarketPulse AI stream interrupted:', streamError.name || 'StreamError');
      sendEvent(res, 'stream_error', { message: answer ? 'The response stream was interrupted. The partial answer is shown.' : 'The AI response stream was interrupted. Please try again.' });
      res.end();
    } finally {
      reader.releaseLock();
    }
  } catch (error) {
    if (error.name === 'TimeoutError' || error.name === 'AbortError') {
      if (res.headersSent) {
        sendEvent(res, 'stream_error', { message: 'The AI request took too long. Please try again.' });
        return res.end();
      }
      return res.status(504).json({ error: { code: 'AI_TIMEOUT', message: 'The AI request took too long. Please try again.' } });
    }
    if (res.headersSent) {
      sendEvent(res, 'stream_error', { message: 'The AI service could not complete this request.' });
      return res.end();
    }
    return next(error);
  }
}


export async function getAccountIntelligence(req, res, next) {
  try {
    if (!/^[a-f\\d]{24}$/i.test(String(req.params.companyId || ''))) {
      return res.status(400).json({ error: { code: 'INVALID_COMPANY_ID', message: 'A valid account ID is required.' } });
    }
    const periodDays = Number(req.query.periodDays || 30);
    if (![7, 30, 90].includes(periodDays)) {
      return res.status(400).json({ error: { code: 'INVALID_REPORTING_PERIOD', message: 'Choose a reporting period of 7, 30 or 90 days.' } });
    }

    const data = await buildAccountIntelligenceContext(req.user, req.params.companyId, periodDays);
    if (!data) {
      return res.status(404).json({ error: { code: 'COMPANY_NOT_FOUND', message: 'Account not found in your permitted workspace.' } });
    }

    const { apiKey, baseUrl, model } = resolveAIProviderConfig(env);
    if (!apiKey) {
      return res.status(503).json({ error: { code: 'AI_NOT_CONFIGURED', message: 'Configure AI_API_KEY on the backend to generate account intelligence.' } });
    }

    const upstream = await fetch(baseUrl.replace(/\\/+$/, '') + '/chat/completions', {
      method: 'POST',
      headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        model,
        messages: [{ role: 'system', content: buildAccountIntelligencePrompt(data) }],
        temperature: 0.3,
        max_completion_tokens: 1200,
        stream: false
      }),
      signal: AbortSignal.timeout(45000)
    });

    if (!upstream.ok) {
      if (upstream.status === 429) return res.status(503).json({ error: { code: 'AI_RATE_LIMITED', message: 'The AI service is busy. Try again shortly.' } });
      console.error('MarketPulse account intelligence provider failed with status:', upstream.status);
      return res.status(502).json({ error: { code: 'AI_PROVIDER_ERROR', message: 'Account intelligence could not be generated. Check provider access and limits.' } });
    }

    const payload = await upstream.json();
    const insight = payload.choices?.[0]?.message?.content;
    if (typeof insight !== 'string' || !insight.trim()) {
      return res.status(502).json({ error: { code: 'AI_EMPTY_RESPONSE', message: 'The AI provider returned an empty account brief.' } });
    }
    return res.json({ data: { insight: insight.trim(), model: payload.model || model, reportingPeriodDays: periodDays, account: data.company } });
  } catch (error) {
    if (error.name === 'TimeoutError' || error.name === 'AbortError') {
      return res.status(504).json({ error: { code: 'AI_TIMEOUT', message: 'Account intelligence took too long. Please try again.' } });
    }
    return next(error);
  }
}

export function getCopilotStatus(req, res) {
  const { apiKey, provider, model } = resolveAIProviderConfig(env);
  return res.json({ data: {
    configured: Boolean(apiKey),
    provider,
    model,
    streaming: true,
    reasoningEffort: 'medium'
  } });
}
