import test from 'node:test';
import assert from 'node:assert/strict';
import {modules,moduleById,normalizeStatus,validationError} from '../shared/modules.js';
import {RecordModels} from '../backend/src/models.js';
import {scope,canRead,canCreate,canChange,cleanObject} from '../backend/src/policy.js';
import {rows} from '../backend/src/demoData.js';

const client={role:'customer',customer:'Apex Electronics',id:'client'};
const staff={role:'employee',id:'staff'};
test('All 24 module definitions have unique IDs and Mongoose models',()=>{
 assert.equal(modules.length,24);assert.equal(new Set(modules.map(m=>m.id)).size,24);
 assert.equal(Object.keys(RecordModels).length,24);
 for(const m of modules)assert.equal(m.fields.length,new Set(m.fields.map(f=>f.key)).size);
});
test('All demo fixtures pass Mongoose validation and project links are valid',async()=>{
 const projects=rows.filter(r=>r.module==='projects');const codes=new Set();
 for(const {module,...data} of rows){
   const key=module+':'+data.customer+':'+data.code;assert(!codes.has(key),key);codes.add(key);
   await new RecordModels[module](data).validate();
   if(data.projectCode)assert(projects.some(p=>p.code===data.projectCode&&p.customer===data.customer),'Bad project link '+data.code);
 }
});
test('Customer scope and restricted modules are enforced',()=>{
 assert.deepEqual(scope(client),{customer:'Apex Electronics',visibility:'Customer'});
 assert.deepEqual(scope(staff),{});
 assert.equal(canRead(client,moduleById.suppliers),false);assert.equal(canRead(staff,moduleById.suppliers),true);
 assert.equal(canCreate(client,moduleById.projects),false);assert.equal(canCreate(client,moduleById['service-requests']),true);
 assert.equal(canChange(client),false);assert.equal(canChange(staff),true);
});
test('Customer intake cannot set customer, status, internal workflow values or arbitrary fields',()=>{
 const r=cleanObject(client,moduleById['service-requests'],{code:'RMA-99',title:'Repair',customer:'Other',status:'Closed',visibility:'Internal',quote:1,approval:'Approved',repair:'done',archived:true,projectCode:'PRJ-1042'});
 assert.equal(r.customer,client.customer);assert.equal(r.status,'Submitted');assert.equal(r.visibility,'Customer');
 assert.equal(r.quote,undefined);assert.equal(r.approval,undefined);assert.equal(r.repair,undefined);assert.equal(r.archived,undefined);
 assert.throws(()=>cleanObject(staff,moduleById.projects,{title:{$ne:''}}),/Invalid value/);
});
test('Immutable record identities cannot be edited',()=>{
 const r=cleanObject(staff,moduleById.projects,{code:'NEW',customer:'Other',title:'Updated',archived:true},{code:'OLD'});
 assert.deepEqual(r,{title:'Updated'});
});
test('Numerical and date constraints reject inconsistent records',async()=>{
 assert(validationError('work-orders',{output:10,passed:9,rework:5}));
 assert(validationError('inventory',{quantity:5,allocated:8,minStock:2,maxStock:10}));
 assert(validationError('inspections',{defects:6,sampleSize:5}));
 assert(validationError('purchase-orders',{quantity:6,received:11}));
 assert(validationError('measurements',{lsl:10,usl:5}));
 await assert.rejects(new RecordModels.projects({code:'P1',title:'test',customer:'Apex',status:'Planning',progress:101}).validate(),/progress/);
});
test('Derived statuses reflect stock and certificate expiry',()=>{
 assert.equal(normalizeStatus('inventory',{quantity:500,allocated:400,minStock:200}),'Low stock');
 assert.equal(normalizeStatus('inventory',{quantity:0,allocated:0,minStock:200}),'Out of stock');
 assert.equal(normalizeStatus('certifications',{status:'Valid',expiryDate:'2000-01-01'}),'Expired');
});
