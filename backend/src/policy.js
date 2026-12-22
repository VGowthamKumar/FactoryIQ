export function scope(user){return user.role==='customer'?{customer:user.customer,visibility:'Customer'}:{};}
export function canRead(user,mod){return user.role!=='customer'||mod.customer;}
export function canCreate(user,mod){return user.role!=='customer'||!!mod.customerCreate;}
export function canChange(user){return user.role!=='customer';}
export function cleanObject(user,mod,input,existing){
  const allowed=['code','title','customer','status','visibility',...mod.fields.map(f=>f.key)];
  // Never copy arbitrary properties or allow MongoDB operators through the input.
  const obj={};
  for(const k of allowed)if(Object.hasOwn(input,k)){
    const v=input[k];
    if(typeof v==='string'||typeof v==='number')obj[k]=v;
    else throw Object.assign(new Error('Invalid value for '+k),{status:400});
  }
  if(existing){delete obj.code;delete obj.customer;}
  if(user.role==='customer'){
    obj.customer=user.customer;obj.visibility='Customer';obj.status=mod.statuses[0];
    // Restrict customer submissions to intake fields, not staff decisions or repair outputs.
    const customerFields={
      forecasts:['code','title','projectCode','period','partNumber','demand','description'],
      'service-requests':['code','title','projectCode','type','serial','reason','tracking'],
      warranty:['code','title','projectCode','serial','purchaseDate','description','failureMode'],
      spares:['code','title','projectCode','partNumber','quantity'],
      discussions:['code','title','projectCode','message']
    }[mod.id]||[];
    for(const k of Object.keys(obj))if(!customerFields.includes(k)&&!['customer','visibility','status'].includes(k))delete obj[k];
    if(mod.id==='spares'){obj.kind='Order';obj.status='Requested';}
    if(mod.id==='forecasts')obj.status='Submitted';
  }
  return obj;
}
