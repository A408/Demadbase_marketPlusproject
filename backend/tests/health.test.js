import test from 'node:test';
import assert from 'node:assert/strict';
import { app } from '../src/app.js';

test('health endpoint reports the API service', async () => {
  const server = app.listen(0);
  try {
    const address = server.address();
    const response = await fetch(`http://127.0.0.1:${address.port}/api/v1/health`);
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.status, 'ok');
    assert.equal(body.service, 'marketpulse-api');
  } finally {
    server.close();
  }
});