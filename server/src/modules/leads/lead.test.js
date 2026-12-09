import test from 'node:test';
import assert from 'node:assert/strict';
import { canTransitionLead } from './lead.service.js';

test('lead stages advance in order and can be marked lost',()=>{
  assert.equal(canTransitionLead('New','Contacted'),true);
  assert.equal(canTransitionLead('Qualified','Proposal'),true);
  assert.equal(canTransitionLead('Negotiation','Converted'),true);
  assert.equal(canTransitionLead('New','Lost'),true);
  assert.equal(canTransitionLead('New','Converted'),false);
  assert.equal(canTransitionLead('Converted','Lost'),false);
  assert.equal(canTransitionLead('Lost','New'),false);
});
