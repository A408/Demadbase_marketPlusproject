import test from 'node:test';
import assert from 'node:assert/strict';
import { Task } from './task.model.js';
import { User } from '../users/user.model.js';
import { Notification } from '../notifications/notification.model.js';
import { createTask, updateTask } from './task.controller.js';

function response() {
  return {
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
}

test('Sales Manager can create a task for an active direct report and notify the assignee', async () => {
  const originals = {
    userFind: User.find,
    userFindOne: User.findOne,
    taskCreate: Task.create,
    taskFindById: Task.findById,
    notificationCreate: Notification.create
  };
  const managerId = '507f1f77bcf86cd799439011';
  const repId = '507f1f77bcf86cd799439022';
  const task = {
    _id: '507f1f77bcf86cd799439033',
    title: 'Call prospect',
    toObject() { return { _id: this._id, title: this.title, assignedTo: repId }; }
  };
  let createdData;
  let notification;
  try {
    User.find = () => ({ distinct: async () => [repId] });
    User.findOne = async (filter) => {
      assert.equal(filter._id, repId);
      assert.equal(filter.active, true);
      return { _id: repId, role: 'Sales Representative' };
    };
    Task.create = async (data) => { createdData = data; return task; };
    Task.findById = () => ({
      populate() { return this; },
      then(resolve, reject) { return Promise.resolve(task).then(resolve, reject); }
    });
    Notification.create = async (data) => { notification = data; return data; };

    const res = response();
    await createTask({
      user: { _id: managerId, role: 'Sales Manager' },
      body: { title: 'Call prospect', dueAt: '2026-12-10T10:00:00.000Z', assignedTo: repId }
    }, res, (error) => { throw error; });

    assert.equal(res.statusCode, 201);
    assert.equal(createdData.assignedTo, repId);
    assert.equal(createdData.createdBy, managerId);
    assert.equal(notification.userId, repId);
    assert.equal(notification.type, 'task_assigned');
  } finally {
    User.find = originals.userFind;
    User.findOne = originals.userFindOne;
    Task.create = originals.taskCreate;
    Task.findById = originals.taskFindById;
    Notification.create = originals.notificationCreate;
  }
});

test('Sales Manager can reassign a task within the team and notify the new assignee', async () => {
  const originals = { userFind: User.find, userFindOne: User.findOne, taskFindOne: Task.findOne, notificationCreate: Notification.create };
  const managerId = '507f1f77bcf86cd799439011';
  const repId = '507f1f77bcf86cd799439022';
  const task = {
    _id: '507f1f77bcf86cd799439033',
    title: 'Follow up',
    assignedTo: managerId,
    createdBy: managerId,
    status: 'Pending',
    save: async function () { this.saved = true; },
    toObject() { return { _id: this._id, assignedTo: this.assignedTo, title: this.title }; }
  };
  let notification;
  try {
    User.find = () => ({ distinct: async () => [repId] });
    User.findOne = async () => ({ _id: repId, role: 'Sales Representative' });
    Task.findOne = async () => task;
    Notification.create = async (data) => { notification = data; return data; };

    const res = response();
    await updateTask({
      params: { id: task._id },
      user: { _id: managerId, role: 'Sales Manager' },
      body: { assignedTo: repId }
    }, res, (error) => { throw error; });

    assert.equal(task.assignedTo, repId);
    assert.equal(task.saved, true);
    assert.equal(notification.userId, repId);
    assert.equal(notification.type, 'task_assigned');
  } finally {
    User.find = originals.userFind;
    User.findOne = originals.userFindOne;
    Task.findOne = originals.taskFindOne;
    Notification.create = originals.notificationCreate;
  }
});

test('Sales Representative cannot assign a task to another user', async () => {
  const originalUserFindOne = User.findOne;
  const originalTaskFindOne = Task.findOne;
  const userId = '507f1f77bcf86cd799439011';
  const otherId = '507f1f77bcf86cd799439022';
  const task = {
    _id: '507f1f77bcf86cd799439033',
    assignedTo: userId,
    createdBy: userId,
    status: 'Pending',
    save: async () => { throw new Error('save should not run'); }
  };
  try {
    User.findOne = async () => ({ _id: otherId, role: 'Sales Representative' });
    Task.findOne = async () => task;
    const res = response();
    await updateTask({
      params: { id: task._id },
      user: { _id: userId, role: 'Sales Representative' },
      body: { assignedTo: otherId }
    }, res, (error) => { throw error; });
    assert.equal(res.statusCode, 403);
    assert.equal(res.body.error.code, 'ASSIGNMENT_FORBIDDEN');
  } finally {
    User.findOne = originalUserFindOne;
    Task.findOne = originalTaskFindOne;
  }
});
