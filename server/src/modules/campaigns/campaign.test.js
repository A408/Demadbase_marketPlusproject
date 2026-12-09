import test from 'node:test';
import assert from 'node:assert/strict';
import { campaignSchema } from './campaign.validation.js';

test('campaign validation accepts supported channels and rejects invalid budgets',()=>{
 const valid={name:'Q4 Jewellery ERP Webinar',channel:'Webinar',budget:25000,status:'Planned'};
 assert.equal(campaignSchema.safeParse(valid).success,true);
 assert.equal(campaignSchema.safeParse({...valid,budget:-1}).success,false);
 assert.equal(campaignSchema.safeParse({...valid,channel:'Door to door'}).success,false);
});
