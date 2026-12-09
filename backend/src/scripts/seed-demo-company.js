import mongoose from 'mongoose';
import { connectDatabase } from '../config/database.js';
import { User } from '../modules/users/user.model.js';
import { Company } from '../modules/companies/company.model.js';

const ownerEmail=(process.env.ADMIN_EMAIL||'').toLowerCase().trim();
if(!ownerEmail){
  console.error('Set ADMIN_EMAIL to the administrator account that should own the demo company.');
  process.exit(1);
}
try{
  await connectDatabase();
  const owner=await User.findOne({email:ownerEmail,role:'Admin'});
  if(!owner)throw new Error('Admin account not found. Run the admin:create command first.');
  const company=await Company.findOneAndUpdate(
    {domain:'jewelflow.local'},
    {$setOnInsert:{name:'JewelFlow ERP',domain:'jewelflow.local',industry:'Software',website:'http://localhost:5174',location:'India',ownerId:owner._id}},
    {upsert:true,new:true,setDefaultsOnInsert:true}
  );
  console.info('Demo company ready:',company.name);
  console.info('Add this value to server/.env as DEMO_COMPANY_ID:');
  console.info(company._id.toString());
  await mongoose.disconnect();
}catch(error){
  console.error(error.message);
  await mongoose.disconnect().catch(()=>{});
  process.exitCode=1;
}
