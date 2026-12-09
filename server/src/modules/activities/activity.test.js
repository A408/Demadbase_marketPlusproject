import test from 'node:test';
import assert from 'node:assert/strict';
import { trackingEventSchema } from './activity.validation.js';

test('tracking endpoint accepts only consented events with UUID visitor and session ids',()=>{
  const event={consent:true,visitorId:'123e4567-e89b-42d3-a456-426614174000',sessionId:'123e4567-e89b-42d3-a456-426614174001',eventType:'pricing',pagePath:'/pricing'};
  assert.equal(trackingEventSchema.safeParse(event).success,true);
  assert.equal(trackingEventSchema.safeParse({...event,consent:false}).success,false);
  assert.equal(trackingEventSchema.safeParse({...event,eventType:'password'}).success,false);
  assert.equal(trackingEventSchema.safeParse({...event,visitorId:'not-a-uuid'}).success,false);
});
