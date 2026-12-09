import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { io as createSocketClient } from 'socket.io-client';

const sourceUri = process.env.TEST_MONGODB_URI;
const sourceDatabase = sourceUri ? new URL(sourceUri).pathname.replace(/^\//, '') : '';

if (!sourceUri) {
  test('task and notification integration suite requires TEST_MONGODB_URI', {
    skip: 'Set TEST_MONGODB_URI to the disposable MongoDB 7 test URI.'
  }, () => {});
} else if (sourceDatabase !== 'marketpulse_test') {
  throw new Error('TEST_MONGODB_URI must point to the disposable marketpulse_test database.');
} else {
  const databaseUrl = new URL(sourceUri);
  databaseUrl.pathname = '/marketpulse_tasks_test';
  const mongoUri = databaseUrl.toString();

  process.env.NODE_ENV = 'test';
  process.env.MONGODB_URI = mongoUri;
  process.env.JWT_ACCESS_SECRET = 'marketpulse-integration-test-secret-32-characters-minimum';

  const mongooseModule = await import('mongoose');
  const mongoose = mongooseModule.default;
  const { app } = await import('../../src/app.js');
  const { User } = await import('../../src/modules/users/user.model.js');
  const { Session } = await import('../../src/modules/auth/session.model.js');
  const { Company } = await import('../../src/modules/companies/company.model.js');
  const { Task } = await import('../../src/modules/tasks/task.model.js');
  const { Notification } = await import('../../src/modules/notifications/notification.model.js');
  const { sweepTaskReminders } = await import('../../src/modules/notifications/notification.service.js');
  const { createAccessToken } = await import('../../src/modules/auth/auth.tokens.js');
  const { configureRealtime, emitUserNotification } = await import('../../src/realtime/socket.js');
  let server;
  let ioServer;
  let baseUrl;
  const socketClients = new Set();

  before(async () => {
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10000 });
    await Promise.all([User.init(), Session.init(), Company.init(), Task.init(), Notification.init()]);
    server = createServer(app);
    ioServer = configureRealtime(server);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  after(async () => {
    for (const client of socketClients) client.disconnect();
    if (ioServer) await new Promise((resolve) => ioServer.close(resolve));
    if (mongoose.connection.readyState === 1) {
      await Promise.all([
        Notification.deleteMany({}),
        Task.deleteMany({}),
        Company.deleteMany({}),
        Session.deleteMany({}),
        User.deleteMany({})
      ]);
      await mongoose.disconnect();
    }
  });

  beforeEach(async () => {
    await Promise.all([
      Notification.deleteMany({}),
      Task.deleteMany({}),
      Company.deleteMany({}),
      Session.deleteMany({}),
      User.deleteMany({})
    ]);
  });

  async function request(path, { method = 'GET', token, body } = {}) {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        ...(body ? { 'content-type': 'application/json' } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {})
      },
      ...(body ? { body: JSON.stringify(body) } : {})
    });
    const data = await response.json().catch(() => null);
    return { response, data };
  }

  async function createAuthenticatedUser({ role, name, email, managerId } = {}) {
    const user = await User.create({
      name,
      email,
      role,
      managerId: managerId || null,
      active: true,
      passwordHash: await bcrypt.hash('integration-password', 4)
    });
    const session = await Session.create({
      userId: user._id,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000)
    });
    return { user, session, token: createAccessToken(user, session._id) };
  }

  function connectSocket(token) {
    const client = createSocketClient(baseUrl, {
      auth: { token },
      transports: ['websocket'],
      reconnection: false
    });
    socketClients.add(client);
    return client;
  }

  function waitForSocket(client) {
    return new Promise((resolve, reject) => {
      client.once('connect', resolve);
      client.once('connect_error', reject);
    });
  }

  test('Manager task assignment persists the task and notifies the assignee; completion notifies its creator', async () => {
    const manager = await createAuthenticatedUser({
      role: 'Sales Manager', name: 'Team Manager', email: 'manager@example.com'
    });
    const representative = await createAuthenticatedUser({
      role: 'Sales Representative', name: 'Team Rep', email: 'rep@example.com', managerId: manager.user._id
    });

    const created = await request('/api/v1/tasks', {
      method: 'POST',
      token: manager.token,
      body: {
        title: 'Call the Acme prospect',
        description: 'Discuss the pricing proposal.',
        assignedTo: representative.user._id.toString(),
        dueAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
      }
    });
    assert.equal(created.response.status, 201);
    const taskId = created.data.data._id;
    assert.equal(created.data.data.assignedTo._id, representative.user._id.toString());

    const assignedNotification = await Notification.findOne({
      userId: representative.user._id,
      type: 'task_assigned',
      resourceId: taskId
    });
    assert.ok(assignedNotification);

    const completed = await request(`/api/v1/tasks/${taskId}`, {
      method: 'PATCH',
      token: representative.token,
      body: { status: 'Completed' }
    });
    assert.equal(completed.response.status, 200);
    assert.equal(completed.data.data.status, 'Completed');
    assert.ok(completed.data.data.completedAt);

    const completionNotification = await Notification.findOne({
      userId: manager.user._id,
      type: 'task_completed',
      resourceId: taskId
    });
    assert.ok(completionNotification);
  });

  test('Sales Representative cannot assign a task to another user or attach an outside company', async () => {
    const representative = await createAuthenticatedUser({
      role: 'Sales Representative', name: 'Assigned Rep', email: 'rep@example.com'
    });
    const outsider = await createAuthenticatedUser({
      role: 'Sales Representative', name: 'Other Rep', email: 'other@example.com'
    });
    const outsideCompany = await Company.create({
      name: 'Outside Account', ownerId: outsider.user._id
    });
    const task = await Task.create({
      title: 'Own follow-up',
      assignedTo: representative.user._id,
      createdBy: representative.user._id,
      dueAt: new Date(Date.now() + 24 * 60 * 60 * 1000)
    });

    const reassigned = await request(`/api/v1/tasks/${task._id}`, {
      method: 'PATCH',
      token: representative.token,
      body: { assignedTo: outsider.user._id.toString() }
    });
    assert.equal(reassigned.response.status, 403);
    assert.equal(reassigned.data.error.code, 'ASSIGNMENT_FORBIDDEN');

    const outsideCompanyTask = await request('/api/v1/tasks', {
      method: 'POST',
      token: representative.token,
      body: {
        title: 'Outside account task',
        companyId: outsideCompany._id.toString(),
        dueAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
      }
    });
    assert.equal(outsideCompanyTask.response.status, 404);
    assert.equal(outsideCompanyTask.data.error.code, 'COMPANY_NOT_FOUND');
  });

  test('Sales Manager task list includes only tasks created by or assigned within the manager team', async () => {
    const manager = await createAuthenticatedUser({
      role: 'Sales Manager', name: 'Team Manager', email: 'manager@example.com'
    });
    const representative = await createAuthenticatedUser({
      role: 'Sales Representative', name: 'Team Rep', email: 'rep@example.com', managerId: manager.user._id
    });
    const outsider = await createAuthenticatedUser({
      role: 'Sales Representative', name: 'Other Rep', email: 'other@example.com'
    });
    const dueAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await Task.create([
      { title: 'Manager task', assignedTo: manager.user._id, createdBy: manager.user._id, dueAt },
      { title: 'Team task', assignedTo: representative.user._id, createdBy: manager.user._id, dueAt },
      { title: 'Outside task', assignedTo: outsider.user._id, createdBy: outsider.user._id, dueAt }
    ]);

    const result = await request('/api/v1/tasks', { token: manager.token });
    assert.equal(result.response.status, 200);
    assert.equal(result.data.meta.total, 2);
    assert.deepEqual(
      new Set(result.data.data.map((task) => task.title)),
      new Set(['Manager task', 'Team task'])
    );
  });

  test('task reminder sweep creates due-soon and overdue notifications only once', async () => {
    const assignee = await createAuthenticatedUser({
      role: 'Sales Representative', name: 'Task Owner', email: 'owner@example.com'
    });
    const dueSoon = await Task.create({
      title: 'Due soon task',
      assignedTo: assignee.user._id,
      createdBy: assignee.user._id,
      dueAt: new Date(Date.now() + 30 * 60 * 1000)
    });
    const overdue = await Task.create({
      title: 'Overdue task',
      assignedTo: assignee.user._id,
      createdBy: assignee.user._id,
      dueAt: new Date(Date.now() - 60 * 60 * 1000)
    });

    const firstSweep = await sweepTaskReminders();
    assert.deepEqual(firstSweep, { dueSoon: 1, overdue: 1 });
    assert.equal(await Notification.countDocuments({ userId: assignee.user._id }), 2);

    const storedDueSoon = await Task.findById(dueSoon._id);
    const storedOverdue = await Task.findById(overdue._id);
    assert.ok(storedDueSoon.reminderSentAt);
    assert.ok(storedOverdue.overdueNotifiedAt);

    const secondSweep = await sweepTaskReminders();
    assert.deepEqual(secondSweep, { dueSoon: 0, overdue: 0 });
    assert.equal(await Notification.countDocuments({ userId: assignee.user._id }), 2);
  });

  test('notifications are private to each user and read operations cannot affect another user', async () => {
    const userA = await createAuthenticatedUser({
      role: 'Sales Representative', name: 'User A', email: 'a@example.com'
    });
    const userB = await createAuthenticatedUser({
      role: 'Sales Representative', name: 'User B', email: 'b@example.com'
    });
    const own = await Notification.create({
      userId: userA.user._id, type: 'task_assigned', title: 'A notification', message: 'For user A'
    });
    const other = await Notification.create({
      userId: userB.user._id, type: 'task_assigned', title: 'B notification', message: 'For user B'
    });

    const list = await request('/api/v1/notifications', { token: userA.token });
    assert.equal(list.response.status, 200);
    assert.equal(list.data.meta.total, 1);
    assert.equal(list.data.meta.unread, 1);
    assert.equal(list.data.data[0]._id, own._id.toString());

    const forbiddenRead = await request(`/api/v1/notifications/${other._id}/read`, {
      method: 'PATCH',
      token: userA.token
    });
    assert.equal(forbiddenRead.response.status, 404);

    const marked = await request(`/api/v1/notifications/${own._id}/read`, {
      method: 'PATCH',
      token: userA.token
    });
    assert.equal(marked.response.status, 200);
    assert.ok(marked.data.data.readAt);

    await Notification.create({
      userId: userA.user._id, type: 'task_reminder', title: 'Another notification', message: 'Also for user A'
    });
    const allRead = await request('/api/v1/notifications/read-all', {
      method: 'PATCH',
      token: userA.token
    });
    assert.equal(allRead.response.status, 200);
    assert.equal(allRead.data.data.updated, 1);

    const listA = await request('/api/v1/notifications', { token: userA.token });
    const listB = await request('/api/v1/notifications', { token: userB.token });
    assert.equal(listA.data.meta.unread, 0);
    assert.equal(listB.data.meta.unread, 1);
  });

  test('Socket.IO delivers notifications only to the verified user room and rejects revoked sessions', async () => {
    const userA = await createAuthenticatedUser({
      role: 'Sales Representative', name: 'Socket A', email: 'socket-a@example.com'
    });
    const userB = await createAuthenticatedUser({
      role: 'Sales Representative', name: 'Socket B', email: 'socket-b@example.com'
    });
    const clientA = connectSocket(userA.token);
    const clientB = connectSocket(userB.token);
    await Promise.all([waitForSocket(clientA), waitForSocket(clientB)]);

    let leakedToB = false;
    clientB.on('notification', () => { leakedToB = true; });
    const receivedByA = new Promise((resolve) => clientA.once('notification', resolve));
    assert.equal(emitUserNotification(userA.user._id, {
      _id: 'private-notification-1',
      title: 'Private task update',
      message: 'Only Socket A should receive this.'
    }), true);
    const received = await receivedByA;
    await new Promise((resolve) => setTimeout(resolve, 100));
    assert.equal(received.title, 'Private task update');
    assert.equal(leakedToB, false);

    await Session.updateOne({ _id: userA.session._id }, { $set: { revokedAt: new Date() } });
    const rejectedClient = connectSocket(userA.token);
    const error = await new Promise((resolve, reject) => {
      rejectedClient.once('connect_error', resolve);
      rejectedClient.once('connect', () => reject(new Error('revoked session must not connect')));
    });
    assert.match(error.message, /Unauthorized/i);
    rejectedClient.disconnect();
  });
}
