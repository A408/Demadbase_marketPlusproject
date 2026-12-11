import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveAIProviderConfig } from './ai.provider-config.js';

test('prefers AI_API_KEY and configured provider URL when both keys exist', () => {
  const config = resolveAIProviderConfig({
    AI_API_KEY: 'direct-provider-key',
    AI_GATEWAY_API_KEY: 'legacy-gateway-key',
    AI_BASE_URL: 'https://api.example.com/v1',
    AI_MODEL: 'example/model'
  });

  assert.equal(config.apiKey, 'direct-provider-key');
  assert.equal(config.baseUrl, 'https://api.example.com/v1');
  assert.equal(config.model, 'example/model');
  assert.equal(config.provider, 'OpenAI-compatible provider');
});

test('falls back to the legacy Gateway key when AI_API_KEY is absent', () => {
  const config = resolveAIProviderConfig({
    AI_GATEWAY_API_KEY: 'legacy-gateway-key',
    AI_BASE_URL: 'https://ai-gateway.vercel.sh/v1',
    AI_MODEL: 'gpt-5.4-mini'
  });

  assert.equal(config.apiKey, 'legacy-gateway-key');
  assert.equal(config.baseUrl, 'https://ai-gateway.vercel.sh/v1');
  assert.equal(config.model, 'openai/gpt-5.4-mini');
  assert.equal(config.provider, 'Vercel AI Gateway');
});


test('uses the configured Groq endpoint and production model with the direct API key', () => {
  const config = resolveAIProviderConfig({
    AI_API_KEY: 'groq-test-key',
    AI_BASE_URL: 'https://api.groq.com/openai/v1',
    AI_MODEL: 'llama-3.3-70b-versatile'
  });

  assert.equal(config.apiKey, 'groq-test-key');
  assert.equal(config.baseUrl, 'https://api.groq.com/openai/v1');
  assert.equal(config.model, 'llama-3.3-70b-versatile');
  assert.equal(config.provider, 'Groq');
});
