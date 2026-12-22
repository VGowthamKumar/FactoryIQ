import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import {config} from './config.js';
import {User,RecordModels,Audit} from './models.js';
import {moduleById,tenants} from '../../shared/modules.js';
if(config.production){console.error('Demo seed is disabled in production.');process.exit(1);}
import {rows} from './demoData.js';
const [A,V,O]=tenants;

try{
 await mongoose.connect(config.mongo,{serverSelectionTimeoutMS:7000});
 await Promise.all([User.init(),...Object.values(RecordModels).map(m=>m.init())]);
 const seedPassword = process.env.SEED_PASSWORD;

if (!seedPassword || seedPassword.length < 12) {
  throw new Error("Set SEED_PASSWORD to a strong password.");
}

const password = await bcrypt.hash(seedPassword, 12);
 for(const account of [
   {name:'Alex Morgan',email:'admin@factoryiq.demo',role:'admin',customer:''},
   {name:'Taylor Lee',email:'employee@factoryiq.demo',role:'employee',customer:''},
   {name:'Jordan Patel',email:'customer@factoryiq.demo',role:'customer',customer:A},
   {name:'Sam Rivera',email:'vertex@factoryiq.demo',role:'customer',customer:V}
 ])await User.updateOne({email:account.email},{$setOnInsert:{...account,password,active:true}},{upsert:true});
 let created=0;
 for(const row of rows){
   const {module,...data}=row;
   if(await RecordModels[module].exists({customer:data.customer,code:data.code}))continue;
   const r=await RecordModels[module].create(data);created++;
   await Audit.create({module,recordId:String(r._id),code:r.code,customer:r.customer,visibility:r.visibility,action:'Created',actor:'Demo seed',summary:'Illustrative '+moduleById[module].singular});
 }
 console.log('Seed complete: '+created+' new records. Demo password: FactoryIQ@123');
}catch(e){console.error('Seed failed:',e.message);process.exitCode=1;}
finally{await mongoose.disconnect();}
