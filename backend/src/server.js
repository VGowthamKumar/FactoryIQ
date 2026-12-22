import mongoose from 'mongoose';
import {config} from './config.js';
import {createApp} from './app.js';
import {RecordModels,User} from './models.js';
if(!config.secret||config.secret.length<32||config.secret.startsWith('replace-with-')){console.error('Set JWT_SECRET to a random value of at least 32 characters in backend/.env. See README.');process.exit(1);}
try{
    await mongoose.connect(config.mongo,{serverSelectionTimeoutMS:7000});
    await Promise.all([User.init(),...Object.values(RecordModels).map(m=>m.init())]);
    createApp().listen(config.port,()=>console.log('FactoryIQ API running on http://localhost:'+config.port+' · MongoDB connected'));
}catch(e){console.error('Unable to start FactoryIQ:',e.message);process.exit(1);}
