import {tenants} from '../../shared/modules.js';
const [A,V,O]=tenants;
const when=(days=0)=>{const d=new Date();d.setDate(d.getDate()+days);return d.toISOString().slice(0,10);};
export const rows=[];
function add(module,customer,code,title,status,fields={}){rows.push({module,customer,code,title,status,visibility:'Customer',...fields});}
add('programs',A,'PG-100','Connected electronics','Active',{owner:'Ananya Rao',site:'Bengaluru',startDate:when(-60),dueDate:when(55)});
add('programs',V,'PG-200','Electric mobility platform','Active',{owner:'Arjun Menon',site:'Pune',startDate:when(-45),dueDate:when(80)});
add('programs',O,'PG-300','Diagnostic devices','Active',{owner:'Priya Shah',site:'Hyderabad',startDate:when(-25),dueDate:when(60)});
const projects=[
 [A,'PRJ-1042','Atlas PCB Assembly','PG-100','Production','Green',78,'Ananya Rao','Bengaluru',28],
 [V,'PRJ-1043','Velo EV Controller','PG-200','NPI','Yellow',54,'Arjun Menon','Pune',14],
 [O,'PRJ-1044','Precision Sensor Module','PG-300','R&D','Green',32,'Priya Shah','Hyderabad',65],
 [A,'PRJ-1045','Orion Power Supply','PG-100','Production','Red',67,'Daniel Kim','Bengaluru',-2],
 [V,'PRJ-1046','Drive Control Unit','PG-200','Production','Green',91,'Meera Nair','Pune',10],
 [O,'PRJ-1047','Pulse Diagnostic Board','PG-300','NPI','Green',45,'Priya Shah','Hyderabad',40]
];
projects.forEach(([c,code,title,programCode,stage,health,progress,owner,site,due],i)=>{
 add('projects',c,code,title,'In progress',{programCode,stage,health,progress,owner,site,startDate:when(-45+i*4),dueDate:when(due),description:'Design, qualify and manufacture assemblies with documented customer acceptance.',delayReason:health==='Red'?'Component shortage on line 2':health==='Yellow'?'Qualification pending':''});
 ['Design freeze','Pilot build','Qualification','Production release'].forEach((title,j)=>add('milestones',c,code+'-M'+(j+1),title,j===0?'Complete':j===1?'In progress':'Planned',{projectCode:code,owner,startDate:when(-30+j*12),dueDate:when(-20+j*12),actualDate:j===0?when(-21):'',dependsOn:j?code+'-M'+j:'',critical:j===2?'Yes':'No'}));
 add('stage-gates',c,'G-'+code,title+' qualification','In review',{projectCode:code,stage:stage==='Production'?'Production':'Qualification',owner,requirements:'Electrical, mechanical and acceptance criteria',checklist:'Design review; prototype test; reliability check',dueDate:when(7)});
 add('engineering',c,'ENG-'+(200+i),title+' assembly BOM','Released',{projectCode:code,kind:'BOM',revision:'B.2',partNumber:'PN-'+(450+i),quantity:24,availability:i===3?'Low stock':'Available',owner});
 add('documents',c,'DOC-'+(200+i),title+' test evidence','Approved',{projectCode:code,category:'Test evidence',revision:'2.0',owner,description:'Sample qualification evidence index. Upload approved test results to attach actual evidence.'});
 add('discussions',c,'DISC-'+(200+i),title+' weekly review','Open',{projectCode:code,message:'Please confirm the next milestone and open actions for the build.',owner});
});
add('engineering',A,'ECO-021','Connector substitution review','In review',{projectCode:'PRJ-1045',kind:'ECO',revision:'C.1',partNumber:'CON-782',availability:'Low stock',owner:'Daniel Kim',impact:'Alternate connector requires mechanical fit verification.'});
[[A,'Bengaluru',12500,10850],[V,'Pune',8900,8100],[O,'Hyderabad',6200,4700]].forEach(([c,site,capacity,actual],i)=>add('sites',c,'SITE-0'+(i+1),site+' manufacturing facility','Operational',{location:site,capacity,actual,changeover:20+i*5,constraints:i===2?'Qualification bench availability':'None'}));
const work=[
 [A,'PRJ-1042','Surface mount assembly','Bengaluru','SMT-01',2400,2300,2245,30,120],
 [A,'PRJ-1042','Final inspection','Bengaluru','QA-02',2000,1920,1885,25,80],
 [V,'PRJ-1043','Controller pilot build','Pune','SMT-02',1200,980,930,40,220],
 [O,'PRJ-1044','Sensor prototype assembly','Hyderabad','R&D-01',700,620,608,8,80],
 [A,'PRJ-1045','Power supply assembly','Bengaluru','LINE-02',2500,1740,1601,80,760],
 [V,'PRJ-1046','Drive unit final build','Pune','LINE-01',3100,3040,2995,32,60],
 [O,'PRJ-1047','Pulse board EVT','Hyderabad','NPI-01',900,810,787,12,90]
];
work.forEach(([c,projectCode,title,site,line,planned,output,passed,rework,wip],i)=>{
 add('work-orders',c,'WO-'+(2301+i),title,i===4?'Blocked':'In progress',{projectCode,site,line,station:'Assembly / test',shift:['A','B','C'][i%3],planned,output,passed,rework,wip,cycleTime:34+i*3,dueDate:when(3+i),bottleneck:i===4?'Connector stock shortage':''});
 add('inspections',c,'INSP-'+(300+i),title+' inspection',i===4?'Fail':'Pass',{projectCode,site,workOrder:'WO-'+(2301+i),station:line,method:i%2?'X-ray':'AOI',sampleSize:100,defects:i===4?12:i+1,defectMode:['Solder bridge','Placement','Voids','Cosmetic'][i%4],date:when(-i),results:'Sample inspection log'});
});
add('quality-issues',A,'NCR-082','Connector solder voids','Investigating',{projectCode:'PRJ-1045',site:'Bengaluru',type:'NCR',severity:'High',owner:'Daniel Kim',dueDate:when(2),containment:'Segregated affected lot',rootCause:'Investigating profile variation'});
add('quality-issues',V,'CAPA-014','Pilot test fixture drift','Corrective action',{projectCode:'PRJ-1043',site:'Pune',type:'CAPA',severity:'Medium',owner:'Arjun Menon',dueDate:when(9),action:'Recalibrate test fixture'});
add('quality-issues',O,'NCR-083','Intermittent sensor reading','Open',{projectCode:'PRJ-1044',site:'Hyderabad',type:'NCR',severity:'Critical',owner:'Priya Shah',dueDate:when(1)});
add('certifications',A,'CERT-001','ISO 9001 quality management','Valid',{projectCode:'PRJ-1042',standard:'ISO',revision:'2015',expiryDate:when(18),renewalDate:when(7),owner:'Ananya Rao'});
add('certifications',V,'CERT-002','IATF automotive quality','Valid',{projectCode:'PRJ-1043',standard:'IATF',revision:'16949',expiryDate:when(140),owner:'Arjun Menon'});
add('certifications',O,'CERT-003','ISO 13485 medical devices','Valid',{projectCode:'PRJ-1044',standard:'ISO',revision:'2016',expiryDate:when(80),owner:'Priya Shah'});
add('audits',A,'AUD-011','SMT process audit','Scheduled',{projectCode:'PRJ-1042',site:'Bengaluru',kind:'Audit',date:when(7),owner:'Quality team',checklist:'Verify calibration, process documentation and records.'});
add('audits',V,'CAL-012','Fixture calibration','Closed',{projectCode:'PRJ-1043',site:'Pune',kind:'Calibration',date:when(-3),closure:'Calibration readings recorded.'});
[10.05,10.01,10.04,9.98,10.06,10.02,9.97,10.04,10.01,10.09,10.02,9.99].forEach((value,i)=>add('measurements',A,'SPC-'+(100+i),'Connector pitch sample '+(i+1),'Recorded',{projectCode:'PRJ-1042',characteristic:'Pitch (mm)',date:when(i-12),value,lsl:9.8,usl:10.2,station:'SMT-01',owner:'Quality team'}));
add('suppliers',A,'SUP-01','Circuit Materials Ltd','Approved',{visibility:'Internal',contact:'Vendor support',email:'supplier@example.test',leadTime:12,score:96});
add('suppliers',V,'SUP-02','Precision Components','Conditional',{visibility:'Internal',contact:'Account manager',email:'parts@example.test',leadTime:18,score:84});
add('purchase-orders',A,'PO-701','Microcontroller replenishment','Placed',{projectCode:'PRJ-1042',supplier:'Circuit Materials Ltd',partNumber:'MCU-32',quantity:2000,received:0,leadTime:12,dueDate:when(8)});
add('purchase-orders',A,'PO-702','Connector expedited order','Delayed',{projectCode:'PRJ-1045',supplier:'Precision Components',partNumber:'CON-782',quantity:1500,received:200,leadTime:18,dueDate:when(-1)});
[[A,'PRJ-1042','PCB substrate','PCB-001',8400,2100,1000,12000],[A,'PRJ-1045','12-pin connectors','CON-782',320,230,500,5000],[V,'PRJ-1043','Microcontroller MCU-32','MCU-32',720,400,400,3000],[O,'PRJ-1044','Optical sensor','SNS-400',1700,600,300,3000],[V,'PRJ-1046','Power MOSFET','MOS-60',6000,1800,1000,10000],[A,'PRJ-1042','Solder paste','SLD-10',0,0,100,1000]].forEach(([c,projectCode,title,sku,quantity,allocated,minStock,maxStock],i)=>add('inventory',c,'INV-'+(501+i),title,'Available',{projectCode,site:c===A?'Bengaluru':c===V?'Pune':'Hyderabad',sku,lot:'LOT-'+(100+i),bin:'A-'+(i+1),quantity,allocated,minStock,maxStock,consignment:'No'}));
add('shipments',A,'SHP-901','Atlas shipment batch 04','In transit',{projectCode:'PRJ-1042',site:'Bengaluru',tracking:'TRK-89402',carrier:'Demo Logistics',destination:'Chennai',shipDate:when(-2),eta:when(3)});
add('shipments',V,'SHP-902','EV controllers pilot batch','Delivered',{projectCode:'PRJ-1043',site:'Pune',tracking:'TRK-89500',carrier:'Demo Logistics',destination:'Mumbai',shipDate:when(-7),eta:when(-2),actualDate:when(-3)});
add('shipments',A,'SHP-903','Power supplies batch 02','Exception',{projectCode:'PRJ-1045',site:'Bengaluru',tracking:'TRK-89525',carrier:'Demo Logistics',destination:'Delhi',shipDate:when(-4),eta:when(-1),exception:'Awaiting customs documentation'});
add('obsolescence',A,'EOL-008','Legacy control connector','NRND',{projectCode:'PRJ-1045',partNumber:'CON-782',alternate:'CON-784',ltbDate:when(90),ltbQuantity:5500,redesign:'Engineering alternate qualification'});
add('forecasts',V,'FC-012','Next quarter EV controller','Committed',{projectCode:'PRJ-1043',period:'Next quarter',partNumber:'EV-C01',demand:10000,actual:9400,mrp:12000,commitment:10000});
add('forecasts',A,'FC-013','Atlas monthly demand','Submitted',{projectCode:'PRJ-1042',period:'Next month',partNumber:'AT-PCB',demand:8500,actual:8000,mrp:9000,commitment:8200});
add('service-requests',A,'RMA-102','Atlas board intermittent reset','Diagnostics',{projectCode:'PRJ-1042',type:'Repair',serial:'AT-10048',reason:'Unexpected reset',tracking:'RMA-IN-102',owner:'Service team',diagnostics:'Power rail and firmware check'});
add('service-requests',V,'RMA-103','EV controller repair','Submitted',{projectCode:'PRJ-1043',type:'RMA',serial:'EV-03511',reason:'No output'});
add('warranty',O,'WAR-201','Sensor warranty review','Review',{projectCode:'PRJ-1044',serial:'SNS-021',purchaseDate:when(-120),coverageEnd:when(245),failureMode:'Signal drift'});
add('spares',A,'SPR-041','Atlas replacement board','Available',{projectCode:'PRJ-1042',kind:'Catalog item',partNumber:'AT-PCB',stock:240});
add('knowledge',A,'KB-01','How to submit a repair request','Published',{category:'FAQ',owner:'Service team',description:'Open RMA & repairs, create a request with product serial number and reason, then attach supporting photos. Track the case from your portal.'});
add('knowledge',V,'KB-02','Qualification review procedure','Published',{category:'Process',owner:'Quality team',description:'Confirm requirements, prototype evidence, test results and approval before production release.'});

