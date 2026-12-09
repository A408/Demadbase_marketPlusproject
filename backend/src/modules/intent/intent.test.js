import test from 'node:test';
import assert from 'node:assert/strict';
import { capIntentScore, getIntentBand, INTENT_POINTS } from './intent.service.js';

test('intent scoring rules match the documented point values',()=>{
  assert.deepEqual(INTENT_POINTS,{homepage:5,product:10,pricing:20,brochure:15,contact:30,repeat_visit:10});
});
test('intent score is capped and mapped to the correct band',()=>{
  assert.equal(capIntentScore(95,20),100);
  assert.equal(capIntentScore(0,5),5);
  assert.equal(getIntentBand(39),'Low');
  assert.equal(getIntentBand(40),'Medium');
  assert.equal(getIntentBand(69),'Medium');
  assert.equal(getIntentBand(70),'High');
});
