import test from 'node:test';
import assert from 'node:assert/strict';
import { postCopilotMessage } from './copilot.controller.js';
function response() { return { status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } }; }

test('Copilot rejects empty and oversized messages before calling the provider', async () => {
  const previousKey = process.env.OPENAI_API_KEY;
  delete process.env.OPENAI_API_KEY;
  try {
    for (const message of ['', 'x'.repeat(1001)]) {
      const res = response();
      await postCopilotMessage({ body: { message }, user: { role: 'Admin' } }, res, (error) => { throw error; });
      assert.equal(res.statusCode, 400);
      assert.equal(res.body.error.code, 'INVALID_COPILOT_MESSAGE');
    }
  } finally {
    if (previousKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = previousKey;
  }
});

test('Copilot reports missing provider configuration instead of returning a fake AI answer', async () => {
  const previousKey = process.env.OPENAI_API_KEY;
  delete process.env.OPENAI_API_KEY;
  try {
    const res = response();
    await postCopilotMessage({ body: { message: 'What should I focus on?' }, user: { role: 'Admin' } }, res, (error) => { throw error; });
    assert.equal(res.statusCode, 503);
    assert.equal(res.body.error.code, 'COPILOT_NOT_CONFIGURED');
  } finally {
    if (previousKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = previousKey;
  }
});
