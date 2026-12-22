import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import multer from 'multer';
import JSZip from 'jszip';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {config} from './config.js';
import {User,RecordModels,Attachment,Audit,SavedView,NoticeRead} from './models.js';
import {modules,moduleById,normalizeStatus,validationError} from '../../shared/modules.js';
import {scope,canRead,canCreate,canChange,cleanObject} from './policy.js';

const fail=(status,message)=>{throw Object.assign(new Error(message),{status});};
const publicUser=u=>({id:String(u._id),name:u.name,email:u.email,role:u.role,customer:u.customer,active:u.active});
const safeRegex=value=>new RegExp(String(value).slice(0,100).replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'i');
const plain=(mod,r)=>({...r,status:normalizeStatus(mod,r),...(mod==='inventory'?{available:r.quantity-r.allocated}:{}),...(mod==='work-orders'?{yield:r.output?+(r.passed/r.output*100).toFixed(1):0}:{}),...(mod==='forecasts'?{accuracy:r.actual?Math.max(0,+(100-Math.abs(r.demand-r.actual)/r.actual*100).toFixed(1)):null}:{})});
const baseQuery=user=>({archived:false,...scope(user)});
const idCheck=id=>{if(!mongoose.isValidObjectId(id))fail(400,'Invalid record ID.');};
const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:8*1024*1024,files:1}});
function resource(req,res,next){
 const mod=moduleById[req.params.module];
 if(!mod||!Object.hasOwn(moduleById,req.params.module))return next(Object.assign(new Error('Unknown module.'),{status:404}));
 if(!canRead(req.user,mod))return next(Object.assign(new Error('You do not have access to this module.'),{status:403}));
 req.mod=mod;req.Model=RecordModels[mod.id];next();
}
async function getRecord(req){
 idCheck(req.params.id);
 const r=await req.Model.findOne({_id:req.params.id,...baseQuery(req.user)});
 if(!r)fail(404,'Record not found.');
 return r;
}
async function audit(user,mod,r,action,summary){
 await Audit.create({module:mod.id,recordId:String(r._id),code:r.code,customer:r.customer,visibility:r.visibility,action,actor:user.name,summary});
}
async function validateLink(user,mod,data){
 if(data.projectCode){
   const p=await RecordModels.projects.exists({code:data.projectCode,customer:data.customer,archived:false,...scope(user)});
   if(!p)fail(400,'Project code must belong to an accessible project for this customer.');
 }
 if(data.programCode){
   const p=await RecordModels.programs.exists({code:data.programCode,customer:data.customer,archived:false,...scope(user)});
   if(!p)fail(400,'Program code must belong to this customer.');
 }
 const error=validationError(mod.id,data);if(error)fail(400,error);
}
async function allRecords(user){
 const entries=await Promise.all(modules.filter(m=>canRead(user,m)).map(async m=>[m.id,(await RecordModels[m.id].find(baseQuery(user)).sort({updatedAt:-1}).limit(500).lean()).map(r=>plain(m.id,r))]));
 return Object.fromEntries(entries);
}
function generateNotices(data){
 const out=[];const today=new Date().toISOString().slice(0,10);
 const add=(module,r,title,detail,severity)=>out.push({key:module+':'+r._id+':'+title,module,recordId:r._id,code:r.code,title,detail,severity,customer:r.customer,at:r.updatedAt});
 for(const r of data.projects||[])if(r.health==='Red'||r.health==='Yellow'||(r.dueDate&&r.dueDate<today&&r.status!=='Completed'))add('projects',r,'Project delivery risk',r.title,r.health==='Red'?'high':'medium');
 for(const r of data.milestones||[])if(r.status==='Delayed'||(r.dueDate&&r.dueDate<today&&!['Complete','Approved'].includes(r.status)))add('milestones',r,'Milestone overdue',r.title,'high');
 for(const r of data.inventory||[])if(['Out of stock','Low stock'].includes(r.status))add('inventory',r,'Material shortage',r.title+' · '+r.available+' available',r.status==='Out of stock'?'high':'medium');
 for(const r of data['quality-issues']||[])if(r.status!=='Closed'&&['High','Critical'].includes(r.severity))add('quality-issues',r,'Quality issue requires attention',r.title,'high');
 for(const r of data.certifications||[])if(['Expired','Renewal due'].includes(r.status))add('certifications',r,'Certification '+r.status.toLowerCase(),r.title,'medium');
 for(const r of data.shipments||[])if(['Exception','Delayed'].includes(r.status)||(r.eta&&r.eta<today&&r.status!=='Delivered'))add('shipments',r,'Shipment exception',r.title,'high');
 for(const r of data.engineering||[])if(['ECO','ECR'].includes(r.kind)&&r.status!=='Superseded')add('engineering',r,'Engineering change',r.title,'medium');
 return out.sort((a,b)=>Number(b.severity==='high')-Number(a.severity==='high')||new Date(b.at)-new Date(a.at));
}
export function createApp(){
 const app=express();app.disable('x-powered-by');
 app.use(helmet({contentSecurityPolicy:false,crossOriginResourcePolicy:{policy:'same-origin'}}));
 app.use(cors({origin:config.origin}));app.use(express.json({limit:'1mb'}));
 app.get('/api/health',(req,res)=>res.json({success:true,database:mongoose.connection.readyState===1?'connected':'disconnected'}));
 app.post('/api/auth/login',rateLimit({windowMs:15*60*1000,limit:30,standardHeaders:'draft-7',legacyHeaders:false,message:{message:'Too many login attempts. Try again later.'}}),async(req,res)=>{
   const {email,password}=req.body||{};
   if(typeof email!=='string'||typeof password!=='string')fail(400,'Email and password are required.');
   const u=await User.findOne({email:email.toLowerCase().trim(),active:true}).select('+password');
   if(!u||!await bcrypt.compare(password,u.password))fail(401,'Invalid email or password.');
   const token=jwt.sign({sub:String(u._id)},config.secret,{algorithm:'HS256',expiresIn:'8h'});
   res.json({token,user:publicUser(u)});
 });
 app.use('/api',async(req,res,next)=>{
   try{
     const token=req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];if(!token)fail(401,'Please sign in.');
     const {sub}=jwt.verify(token,config.secret,{algorithms:['HS256']});
     const u=await User.findOne({_id:sub,active:true});if(!u)fail(401,'Account unavailable.');
     req.user=publicUser(u);next();
   }catch(e){next(Object.assign(new Error(e.status?e.message:'Session expired. Please sign in again.'),{status:401}));}
 });
 app.get('/api/auth/me',(req,res)=>res.json(req.user));
 app.post('/api/auth/password',async(req,res)=>{
   const {currentPassword,newPassword}=req.body;
   if(typeof currentPassword!=='string'||typeof newPassword!=='string'||newPassword.length<10||newPassword.length>72)fail(400,'New password must have 10–72 characters.');
   const u=await User.findById(req.user.id).select('+password');
   if(!await bcrypt.compare(currentPassword,u.password))fail(400,'Current password is incorrect.');
   u.password=await bcrypt.hash(newPassword,12);await u.save();res.json({message:'Password updated.'});
 });
 app.get('/api/dashboard',async(req,res)=>{
   const data=await allRecords(req.user);
   const history=await Audit.find({...scope(req.user),...(req.user.role==='customer'?{module:{$in:modules.filter(m=>m.customer).map(m=>m.id)}}:{})}).sort({at:-1}).limit(15).lean();
   const reads=await NoticeRead.find({userId:req.user.id}).lean(); const seen=new Set(reads.map(x=>x.key));
   res.json({data,history,notices:generateNotices(data).map(n=>({...n,read:seen.has(n.key)}))});
 });
 app.post('/api/notices/read',async(req,res)=>{
   if(typeof req.body.key!=='string'||req.body.key.length>300)fail(400,'Invalid notification.');
   await NoticeRead.updateOne({userId:req.user.id,key:req.body.key},{$setOnInsert:{userId:req.user.id,key:req.body.key}},{upsert:true});res.json({ok:true});
 });
 app.get('/api/search',async(req,res)=>{
   const q=String(req.query.q||'').trim();if(!q)return res.json([]);
   const results=[];const rx=safeRegex(q);
   for(const m of modules.filter(m=>canRead(req.user,m))){
     const searchable=['title','code',...m.fields.filter(f=>['text','textarea','project'].includes(f.type)).map(f=>f.key)];
     const items=await RecordModels[m.id].find({...baseQuery(req.user),$or:searchable.map(k=>({[k]:rx}))}).limit(8).lean();
     results.push(...items.map(r=>({module:m.id,moduleTitle:m.title,id:r._id,code:r.code,title:r.title,customer:r.customer})));
   }
   res.json(results.slice(0,60));
 });
 app.get('/api/views',async(req,res)=>res.json(await SavedView.find({userId:req.user.id}).sort({createdAt:-1}).lean()));
 app.post('/api/views',async(req,res)=>{
   const {module,name,search,status,customer}=req.body;
   if(!moduleById[module]||typeof name!=='string'||!name.trim())fail(400,'Module and view name required.');
   res.status(201).json(await SavedView.create({userId:req.user.id,module,name:name.slice(0,80),search:String(search||'').slice(0,100),status:String(status||''),customer:req.user.role==='customer'?req.user.customer:String(customer||'')}));
 });
 app.delete('/api/views/:id',async(req,res)=>{idCheck(req.params.id);await SavedView.deleteOne({_id:req.params.id,userId:req.user.id});res.json({ok:true});});
 app.get('/api/records/:module',resource,async(req,res)=>{
   const query=baseQuery(req.user);const {q,customer,project}=req.query;
   if(q){const rx=safeRegex(q);query.$or=['code','title','projectCode'].map(k=>({[k]:rx}));}
   if(customer&&req.user.role!=='customer')query.customer=String(customer);
   if(project)query.projectCode=String(project);
   const list=await req.Model.find(query).sort({updatedAt:-1}).limit(500).lean();
   res.json(list.map(r=>plain(req.mod.id,r)));
 });
 app.post('/api/records/:module',resource,async(req,res)=>{
   if(!canCreate(req.user,req.mod))fail(403,'You cannot create this type of record.');
   const data=cleanObject(req.user,req.mod,req.body);
   if(!data.title||!data.code||!data.customer)fail(400,'Code, name and customer are required.');
   if(req.user.role==='customer'&&req.mod.fields.some(f=>f.key==='projectCode')&&!data.projectCode)fail(400,'Select one of your projects.');
   await validateLink(req.user,req.mod,data);
   const r=await req.Model.create({...data,createdBy:req.user.id,status:data.status||req.mod.statuses[0]});
   await audit(req.user,req.mod,r,'Created','Created '+r.title);
   res.status(201).json(plain(req.mod.id,r.toObject()));
 });
 app.get('/api/records/:module/:id',resource,async(req,res)=>res.json(plain(req.mod.id,(await getRecord(req)).toObject())));
 app.put('/api/records/:module/:id',resource,async(req,res)=>{
   if(!canChange(req.user))fail(403,'You cannot edit this record.');
   const r=await getRecord(req);const changes=cleanObject(req.user,req.mod,req.body,r);
   const changed=Object.keys(changes).filter(k=>String(r[k]??'')!==String(changes[k]));
   await validateLink(req.user,req.mod,{...r.toObject(),...changes});
   Object.assign(r,changes);await r.save();
   await audit(req.user,req.mod,r,'Updated',changed.length?'Changed '+changed.join(', '):'Saved record');
   res.json(plain(req.mod.id,r.toObject()));
 });
 app.delete('/api/records/:module/:id',resource,async(req,res)=>{
   if(!canChange(req.user))fail(403,'You cannot archive this record.');
   const r=await getRecord(req);r.archived=true;await r.save();await audit(req.user,req.mod,r,'Archived','Archived '+r.title);res.json({ok:true});
 });
 app.get('/api/records/:module/:id/history',resource,async(req,res)=>{
   const r=await getRecord(req);res.json(await Audit.find({module:req.mod.id,recordId:String(r._id),...scope(req.user)}).sort({at:-1}).limit(100).lean());
 });
 app.post('/api/records/:module/:id/comments',resource,async(req,res)=>{
   const r=await getRecord(req);if(!['discussions','documents','projects'].includes(req.mod.id))fail(400,'Comments not enabled.');
   const msg=req.body.message;if(typeof msg!=='string'||!msg.trim()||msg.length>4000)fail(400,'Enter a message (max 4000 characters).');
   r.comments.push({author:req.user.name,message:msg.trim(),at:new Date()});await r.save();await audit(req.user,req.mod,r,'Commented','Added discussion comment');res.json(r.comments);
 });
 app.post('/api/records/:module/:id/files',resource,upload.single('file'),async(req,res)=>{
   const r=await getRecord(req);
   if(!req.mod.files||(!canChange(req.user)&&!(req.mod.customerCreate&&r.createdBy===req.user.id)))fail(403,'Upload not permitted.');
   if(!req.file)fail(400,'Select a file.');
   if(r.attachments.length>=30)fail(400,'Maximum 30 files per record.');
   const name=req.file.originalname.replace(/[\/\\\x00-\x1f]/g,'_').slice(0,180);
   const a=await Attachment.create({name,mime:req.file.mimetype,data:req.file.buffer});
   r.attachments.push({name,mime:a.mime,size:req.file.size,fileId:a._id,revision:String(req.body.revision||r.revision||'1').slice(0,60),addedAt:new Date()});
   await r.save();await audit(req.user,req.mod,r,'Uploaded','Uploaded '+name);res.status(201).json(r.attachments);
 });
 app.get('/api/records/:module/:id/files/:fileId',resource,async(req,res)=>{
   const r=await getRecord(req);idCheck(req.params.fileId);
   if(!r.attachments.some(a=>String(a.fileId)===req.params.fileId))fail(404,'File not found.');
   const file=await Attachment.findById(req.params.fileId);if(!file)fail(404,'File not found.');
   res.attachment(file.name);res.type('application/octet-stream');res.send(file.data);
 });
 app.post('/api/records/service-requests/:id/quote-decision',async(req,res)=>{
   if(req.user.role!=='customer')fail(403,'Only customer accounts can respond to a quote here.');
   idCheck(req.params.id);const r=await RecordModels['service-requests'].findOne({_id:req.params.id,...baseQuery(req.user)});
   if(!r)fail(404,'Service request not found.');
   if(r.status!=='Awaiting approval'||!['Approved','Rejected'].includes(req.body.decision))fail(400,'Only a pending quote can be approved or rejected.');
   r.approval=req.body.decision;r.status=req.body.decision==='Approved'?'Repairing':'Triage';await r.save();
   await audit(req.user,moduleById['service-requests'],r,'Quote decision',r.approval+' quote');res.json(plain('service-requests',r.toObject()));
 });
 app.get('/api/records/:module/:id/bundle',resource,async(req,res)=>{
   const r=await getRecord(req);const zip=new JSZip();let bytes=0;
   async function pack(record,prefix){
     const clean=record.toObject?record.toObject():record;delete clean.__v;
     zip.file(prefix+'record.json',JSON.stringify(clean,null,2));
     for(const [i,a] of record.attachments.entries()){
       bytes+=Number(a.size||0);if(bytes>100*1024*1024)fail(400,'Evidence package exceeds 100 MB. Download individual records instead.');
       const file=await Attachment.findById(a.fileId);if(file)zip.file(prefix+(i+1)+'-'+file.name,file.data);
     }
   }
   await pack(r,'');
   if(req.mod.id==='projects'){
     for(const m of modules.filter(m=>m.files&&canRead(req.user,m)&&m.fields.some(f=>f.key==='projectCode'))){
       const related=await RecordModels[m.id].find({...baseQuery(req.user),customer:r.customer,projectCode:r.code}).limit(100);
       for(const [i,doc] of related.entries())await pack(doc,m.id+'/'+(i+1)+'-'+String(doc._id)+'/');
     }
   }
   res.attachment(r.code+'-evidence.zip').type('application/zip').send(await zip.generateAsync({type:'nodebuffer'}));
 });
 const admin=(req,res,next)=>req.user.role==='admin'?next():next(Object.assign(new Error('Admin access required.'),{status:403}));
 app.get('/api/users',admin,async(req,res)=>res.json((await User.find().sort({createdAt:-1})).map(publicUser)));
 app.post('/api/users',admin,async(req,res)=>{
   const {name,email,password,role,customer}=req.body;
   if(typeof name!=='string'||!name.trim()||typeof email!=='string'||!/^\S+@\S+\.\S+$/.test(email)||typeof password!=='string'||password.length<10||password.length>72||!['admin','employee','customer'].includes(role)||(role==='customer'&&(typeof customer!=='string'||!customer.trim())))fail(400,'Valid name, email, password (10–72 characters), role and customer account for customers required.');
   const u=await User.create({name,email,password:await bcrypt.hash(password,12),role,customer:role==='customer'?customer:''});res.status(201).json(publicUser(u));
 });
 app.patch('/api/users/:id',admin,async(req,res)=>{
   idCheck(req.params.id);if(req.params.id===req.user.id)fail(400,'You cannot deactivate your own account.');
   if(typeof req.body.active!=='boolean')fail(400,'Active must be true or false.');
   const u=await User.findByIdAndUpdate(req.params.id,{active:req.body.active},{new:true});if(!u)fail(404,'User not found.');res.json(publicUser(u));
 });
 app.use('/api',(req,res)=>res.status(404).json({message:'API endpoint not found.'}));
 const dist=fileURLToPath(new URL('../../frontend/dist',import.meta.url));
 if(existsSync(dist)){app.use(express.static(dist));app.get(/.*/,(req,res)=>res.sendFile(dist+'/index.html'));}
 app.use((err,req,res,next)=>{
   console.error(err.message);
   const status=err.status||(err.code===11000?409:err.name==='ValidationError'||err.name==='CastError'||err instanceof multer.MulterError?400:500);
   const message=err.code===11000?'This code or email already exists for the account.':status===500?'Unexpected server error.':err.message;
   res.status(status).json({message});
 });
 return app;
}
