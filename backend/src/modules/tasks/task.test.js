import test from 'node:test';
import assert from 'node:assert/strict';
import { canTransitionTask,getTaskDisplayStatus } from './task.service.js';

test('task status transitions are controlled',()=>{
 assert.equal(canTransitionTask('Pending','In Progress'),true);
 assert.equal(canTransitionTask('In Progress','Completed'),true);
 assert.equal(canTransitionTask('Completed','Pending'),false);
});
test('overdue is derived and completed tasks are never overdue',()=>{
 const dueAt=new Date('2020-01-01T00:00:00Z');
 assert.equal(getTaskDisplayStatus({status:'Pending',dueAt},new Date('2021-01-01T00:00:00Z')),'Overdue');
 assert.equal(getTaskDisplayStatus({status:'Completed',dueAt},new Date('2021-01-01T00:00:00Z')),'Completed');
});
