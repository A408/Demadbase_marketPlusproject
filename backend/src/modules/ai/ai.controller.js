import { env } from '../../config/env.js';
import { buildBusinessContext, buildAssistantSystemPrompt } from './ai.service.js';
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

    const endpoint = `${baseUrl.replace(/\\/+$/, '')}/chat/completions`;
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
        const lines = buffer.split(/\\r?\\n/);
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
