// Optional end-to-end test. Requires the development API, seeded database and demo accounts.
import assert from 'node:assert/strict';
const base=process.env.API_URL||'http://localhost:5000/api';
const request=async(path,token,method='GET',body)=>{
 const res=await fetch(base+path,{method,headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
 return {status:res.status,data:await res.json()};
};
const login=async(email)=>{const r=await request('/auth/login',null,'POST',{email,password:'FactoryIQ@123'});assert.equal(r.status,200);return r.data.token;};
const health=await request('/health');assert.equal(health.data.database,'connected');
const admin=await login('admin@factoryiq.demo'),client=await login('customer@factoryiq.demo'),vertex=await login('vertex@factoryiq.demo');
const projectData={code:'TEST-'+Date.now(),title:'API integration test',customer:'Apex Electronics',status:'Planning',stage:'R&D',health:'Green',progress:0,visibility:'Customer'};
const created=await request('/records/projects',admin,'POST',projectData);assert.equal(created.status,201);
const id=created.data._id;
try{
 assert.equal((await request('/records/projects/'+id,admin)).status,200);
 assert.equal((await request('/records/projects/'+id,client)).status,200);
 assert.equal((await request('/records/projects/'+id,vertex)).status,404);
 assert.equal((await request('/records/projects/'+id,client,'PUT',{title:'Forbidden'})).status,403);
 assert.equal((await request('/records/projects',client,'POST',projectData)).status,403);
 const updated=await request('/records/projects/'+id,admin,'PUT',{progress:45,status:'In progress'});
 assert.equal(updated.status,200);assert.equal(updated.data.progress,45);
 assert.equal((await request('/records/projects/'+id+'/history',admin)).data.length,2);
 const list=await request('/records/projects',client);assert(list.data.every(x=>x.customer==='Apex Electronics'&&x.visibility==='Customer'));
 const suppliers=await request('/records/suppliers',client);assert.equal(suppliers.status,403);
 assert.equal((await request('/users',client)).status,403);
 console.log('Login, CRUD, audit history and cross-customer isolation passed.');
}finally{
 const archived=await request('/records/projects/'+id,admin,'DELETE');assert.equal(archived.status,200);
 assert.equal((await request('/records/projects/'+id,admin)).status,404);
}
