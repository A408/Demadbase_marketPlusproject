import test from 'node:test';
import assert from 'node:assert/strict';
import { trackingEventSchema } from './activity.validation.js';
import { Activity } from './activity.model.js';

test('tracking endpoint accepts only consented events with UUID visitor and session ids',()=>{
  const event={consent:true,visitorId:'123e4567-e89b-42d3-a456-426614174000',sessionId:'123e4567-e89b-42d3-a456-426614174001',eventType:'pricing',pagePath:'/pricing'};
  assert.equal(trackingEventSchema.safeParse(event).success,true);
  assert.equal(trackingEventSchema.safeParse({...event,consent:false}).success,false);
  assert.equal(trackingEventSchema.safeParse({...event,eventType:'password'}).success,false);
  assert.equal(trackingEventSchema.safeParse({...event,visitorId:'not-a-uuid'}).success,false);
});

test('tracking event accepts and normalizes a website domain', () => {
  const event = {
    consent: true,
    visitorId: '123e4567-e89b-42d3-a456-426614174000',
    sessionId: '123e4567-e89b-42d3-a456-426614174001',
    eventType: 'brochure',
    siteDomain: ' WWW.Acme.Example '
  };
  const parsed = trackingEventSchema.safeParse(event);
  assert.equal(parsed.success, true);
  assert.equal(parsed.data.siteDomain, 'www.acme.example');
});

test('activity records define a 365-day retention index', () => {
  const retentionIndex = Activity.schema.indexes().find(([fields, options]) =>
    fields.occurredAt === 1 && options.expireAfterSeconds === 31536000
  );
  assert.ok(retentionIndex);
});
