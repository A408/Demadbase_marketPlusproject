import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { registerGracefulShutdown } from '../src/lifecycle/graceful-shutdown.js';

test('graceful shutdown stops reminders, closes realtime and disconnects MongoDB once', async () => {
  const processRef = new EventEmitter();
  processRef.exitCode = 0;
  const calls = [];
  const logger = { info: (message) => calls.push(message), error: (error) => calls.push(error) };
  const reminderTask = { destroy: async () => { calls.push('reminders'); } };
  const realtimeServer = { close: (callback) => { calls.push('realtime'); queueMicrotask(callback); } };
  const disconnectDatabase = async () => { calls.push('database'); };

  const shutdown = registerGracefulShutdown({
    reminderTask,
    realtimeServer,
    disconnectDatabase,
    processRef,
    logger
  });

  await Promise.all([shutdown('SIGTERM'), shutdown('SIGINT')]);
  processRef.emit('SIGTERM');

  assert.deepEqual(calls.filter((item) => typeof item === 'string'), [
    'Received SIGTERM; starting graceful shutdown.',
    'reminders',
    'realtime',
    'database',
    'MarketPulse shutdown completed.'
  ]);
  assert.equal(processRef.exitCode, 0);
});

test('shutdown attempts every cleanup step and sets a failing exit code when one fails', async () => {
  const processRef = new EventEmitter();
  processRef.exitCode = 0;
  const calls = [];
  const logger = { info: () => {}, error: () => {} };
  const shutdown = registerGracefulShutdown({
    reminderTask: { destroy: async () => { calls.push('reminders'); throw new Error('cron close failed'); } },
    realtimeServer: { close: (callback) => { calls.push('realtime'); queueMicrotask(callback); } },
    disconnectDatabase: async () => { calls.push('database'); },
    processRef,
    logger
  });

  await assert.rejects(shutdown('SIGTERM'), AggregateError);
  assert.deepEqual(calls, ['reminders', 'realtime', 'database']);
  assert.equal(processRef.exitCode, 1);
});
