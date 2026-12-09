import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { io as createClient } from 'socket.io-client';
import { configureRealtime, emitUserNotification, userNotificationRoom } from './socket.js';
import { createAccessToken } from '../modules/auth/auth.tokens.js';
import { Session } from '../modules/auth/session.model.js';
import { User } from '../modules/users/user.model.js';

test('notification room names are derived from a single verified user id', () => {
  assert.equal(userNotificationRoom('user-123'), 'user:user-123');
});

test('realtime notifications are delivered only to the authenticated user room', async () => {
  const originalFindSession = Session.findOne;
  const originalFindUser = User.findById;
  const httpServer = createServer();
  const ioServer = configureRealtime(httpServer);
  const userA = '507f1f77bcf86cd799439011';
  const userB = '507f1f77bcf86cd799439022';
  const tokenA = createAccessToken({ _id: userA, role: 'Sales Representative' }, '507f1f77bcf86cd799439031');
  const tokenB = createAccessToken({ _id: userB, role: 'Sales Representative' }, '507f1f77bcf86cd799439032');
  let clientA;
  let clientB;

  try {
    Session.findOne = async (filter) => ({
      _id: filter._id,
      userId: filter.userId,
      revokedAt: null,
      expiresAt: new Date(Date.now() + 60_000)
    });
    User.findById = (id) => ({ select: async () => ({ _id: id, active: true }) });

    await new Promise((resolve) => httpServer.listen(0, resolve));
    const address = httpServer.address();
    const url = `http://127.0.0.1:${address.port}`;
    clientA = createClient(url, { auth: { token: tokenA }, transports: ['websocket'] });
    clientB = createClient(url, { auth: { token: tokenB }, transports: ['websocket'] });
    await Promise.all([
      new Promise((resolve, reject) => { clientA.once('connect', resolve); clientA.once('connect_error', reject); }),
      new Promise((resolve, reject) => { clientB.once('connect', resolve); clientB.once('connect_error', reject); })
    ]);

    let leakedToB = false;
    clientB.on('notification', () => { leakedToB = true; });
    const receivedByA = new Promise((resolve) => clientA.once('notification', resolve));
    emitUserNotification(userA, { _id: 'notification-1', title: 'Private update', message: 'Only user A should receive this.' });
    const notification = await receivedByA;
    await new Promise((resolve) => setTimeout(resolve, 75));

    assert.equal(notification.title, 'Private update');
    assert.equal(leakedToB, false);
  } finally {
    clientA?.disconnect();
    clientB?.disconnect();
    Session.findOne = originalFindSession;
    User.findById = originalFindUser;
    await new Promise((resolve) => ioServer.close(resolve));
  }
});

test('socket authentication rejects a token without an active persisted session', async () => {
  const originalFindSession = Session.findOne;
  const httpServer = createServer();
  const ioServer = configureRealtime(httpServer);
  const token = createAccessToken(
    { _id: '507f1f77bcf86cd799439011', role: 'Admin' },
    '507f1f77bcf86cd799439032'
  );
  let client;
  try {
    Session.findOne = async () => null;
    await new Promise((resolve) => httpServer.listen(0, resolve));
    client = createClient(`http://127.0.0.1:${httpServer.address().port}`, {
      auth: { token },
      transports: ['websocket'],
      reconnection: false
    });
    const error = await new Promise((resolve, reject) => {
      client.once('connect_error', resolve);
      client.once('connect', () => reject(new Error('socket should not connect')));
    });
    assert.match(error.message, /Unauthorized/i);
  } finally {
    client?.disconnect();
    Session.findOne = originalFindSession;
    await new Promise((resolve) => ioServer.close(resolve));
  }
});
