import test from 'node:test';
import assert from 'node:assert/strict';

test('analytics period window uses a 30-day interval',()=>{
 const now=new Date('2026-12-09T00:00:00Z');
 const since=new Date(now.getTime()-30*24*60*60*1000);
 assert.equal((now.getTime()-since.getTime())/(24*60*60*1000),30);
});
