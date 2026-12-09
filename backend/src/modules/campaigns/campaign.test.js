import test from 'node:test';
import assert from 'node:assert/strict';
import { campaignSchema } from './campaign.validation.js';
import { canTransitionCampaign } from './campaign.service.js';

test('campaign validation accepts supported channels and rejects invalid budgets',()=>{
 const valid={name:'Q4 Jewellery ERP Webinar',channel:'Webinar',budget:25000,status:'Planned'};
 assert.equal(campaignSchema.safeParse(valid).success,true);
 assert.equal(campaignSchema.safeParse({...valid,budget:-1}).success,false);
 assert.equal(campaignSchema.safeParse({...valid,channel:'Door to door'}).success,false);
});
test('campaign lifecycle only allows supported transitions',()=>{
 assert.equal(canTransitionCampaign('Draft','Planned'),true);
 assert.equal(canTransitionCampaign('Planned','Active'),true);
 assert.equal(canTransitionCampaign('Active','Completed'),true);
 assert.equal(canTransitionCampaign('Completed','Active'),false);
 assert.equal(canTransitionCampaign('Draft','Completed'),false);
});
