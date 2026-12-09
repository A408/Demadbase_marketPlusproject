import test from 'node:test';
import assert from 'node:assert/strict';
import { createCompanySchema } from './company.validation.js';

test('company validation normalizes domains and requires a name',()=>{
  const parsed=createCompanySchema.safeParse({name:'  Acme Systems  ',domain:'https://www.acme.example/products',industry:'Software'});
  assert.equal(parsed.success,true);
  assert.equal(parsed.data.name,'Acme Systems');
  assert.equal(parsed.data.domain,'acme.example');
  assert.equal(createCompanySchema.safeParse({name:'x'}).success,false);
});
