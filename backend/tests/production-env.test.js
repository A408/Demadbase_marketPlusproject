import test from 'node:test';
import assert from 'node:assert/strict';
import { productionConfigErrors } from '../src/config/env.js';

const secret = 'production-secret-value-that-is-at-least-32-characters-long';
const validConfig = {
  NODE_ENV: 'production',
  MONGODB_URI: 'mongodb+srv://marketpulse.example.net/marketpulse',
  JWT_ACCESS_SECRET: secret,
  CORS_ORIGINS: 'https://app.example.com,https://demo.example.com'
};
const validSource = {
  MONGODB_URI: validConfig.MONGODB_URI,
  JWT_ACCESS_SECRET: secret,
  CORS_ORIGINS: validConfig.CORS_ORIGINS
};

test('accepts explicitly configured production database, secret and HTTPS origins', () => {
  assert.deepEqual(productionConfigErrors(validConfig, validSource), []);
});

test('rejects missing production environment values', () => {
  const errors = productionConfigErrors(validConfig, {});
  assert.equal(errors.length, 3);
});

test('rejects the development JWT fallback', () => {
  const config = { ...validConfig, JWT_ACCESS_SECRET: 'development-only-secret-change-before-production-123' };
  const source = { ...validSource, JWT_ACCESS_SECRET: config.JWT_ACCESS_SECRET };
  assert.ok(productionConfigErrors(config, source).some((error) => error.includes('development fallback')));
});

test('rejects loopback database hosts and non-HTTPS CORS origins', () => {
  const config = {
    ...validConfig,
    MONGODB_URI: 'mongodb://127.0.0.1:27017/marketpulse',
    CORS_ORIGINS: 'http://localhost:5173,https://app.example.com/path'
  };
  const source = {
    ...validSource,
    MONGODB_URI: config.MONGODB_URI,
    CORS_ORIGINS: config.CORS_ORIGINS
  };
  const errors = productionConfigErrors(config, source);
  assert.ok(errors.some((error) => error.includes('loopback')));
  assert.ok(errors.some((error) => error.includes('exact HTTPS origins')));
});

test('does not apply production-only checks to development', () => {
  assert.deepEqual(productionConfigErrors({ NODE_ENV: 'development' }, {}), []);
});
