import React,{useMemo,useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {ResponsiveContainer,BarChart,Bar,CartesianGrid,XAxis,YAxis,Tooltip,PieChart,Pie,Cell,LineChart,Line,ReferenceLine} from 'recharts';
import {Badge,Progress,Stat,Empty,Icon,PageTitle,fmt,dateFmt} from './ui.jsx';
export const sum=(rows,key)=>rows.reduce((n,r)=>n+Number(r[key]||0),0);
export const percent=(n,d)=>d?(n/d*100).toFixed(1)+'%':'—';
const colors=['#147d72','#f5aa42','#e35f5e'];
export function Dashboard({snapshot,user,refresh,loading}){
 const nav=useNavigate();const [customer,setCustomer]=useState('');const all=snapshot.data||{};const filtered=Object.fromEntries(Object.entries(all).map(([key,rows])=>[key,customer?rows.filter(r=>r.customer===customer):rows]));
 const p=filtered.projects||[],w=filtered['work-orders']||[],s=filtered.shipments||[],q=filtered['quality-issues']||[],sites=filtered.sites||[];
 const customers=[...new Set(Object.values(all).flat().map(r=>r.customer))].sort();
 const counts=['Green','Yellow','Red'].map((health,i)=>({name:['On track','At risk','Delayed'][i],value:p.filter(r=>r.health===health).length,color:colors[i]}));
 const chart=[...new Set(w.map(r=>r.site||'Other'))].map(site=>({site,Planned:sum(w.filter(r=>(r.site||'Other')===site),'planned'),Actual:sum(w.filter(r=>(r.site||'Other')===site),'output')}));
 const delivered=s.filter(r=>r.status==='Delivered'&&r.actualDate&&r.eta);
 const risks=(snapshot.notices||[]).filter(n=>!customer||n.customer===customer);
 const go=(id,record)=>nav('/modules/'+id+(record?'/'+record:''));
 return <>
  <PageTitle eyebrow="OVERVIEW" title="Manufacturing dashboard" description={'Welcome back, '+user.name.split(' ')[0]+'. Here’s your manufacturing performance at a glance.'} actions={<>{user.role!=='customer'&&<select aria-label="Filter customer" value={customer} onChange={e=>setCustomer(e.target.value)}><option value="">All customers</option>{customers.map(c=><option key={c}>{c}</option>)}</select>}<button className="button secondary" onClick={refresh} disabled={loading}><Icon name="RefreshCw" size={16}/> Refresh</button><button className="button primary" onClick={()=>nav('/reports')}><Icon name="ChartNoAxesCombined" size={17}/> Reports</button></>}/>
  <div className="summary-line"><span><i className="live-dot"/> {loading?'Refreshing…':'Live workspace'}</span><span>Updates every 30 seconds</span><span className="spacer"/><span><Icon name="CalendarDays" size={14}/> {new Date().toLocaleDateString('en-IN',{day:'numeric',month:'long',year:'numeric'})}</span></div>
  <div className="stats-grid">
   <Stat label="Active projects" value={fmt(p.filter(r=>r.status!=='Completed').length)} caption={counts[0].value+' projects on track'} icon="FolderKanban" onClick={()=>go('projects')}/>
   <Stat label="Production yield" value={percent(sum(w,'passed'),sum(w,'output'))} caption={fmt(sum(w,'output'))+' units produced'} icon="Factory" color="blue" onClick={()=>go('work-orders')}/>
   <Stat label="On-time delivery" value={percent(delivered.filter(r=>r.actualDate<=r.eta).length,delivered.length)} caption={delivered.length+' completed deliveries with dates'} icon="Truck" color="purple" onClick={()=>go('shipments')}/>
   <Stat label="Capacity utilization" value={percent(sum(sites,'actual'),sum(sites,'capacity'))} caption={sites.length+' facilities'} icon="Gauge" color="teal" onClick={()=>go('sites')}/>
   <Stat label="Open quality issues" value={fmt(q.filter(r=>r.status!=='Closed').length)} caption={q.filter(r=>r.status!=='Closed'&&['High','Critical'].includes(r.severity)).length+' high-priority issues'} icon="ShieldAlert" color="amber" onClick={()=>go('quality-issues')}/>
   <Stat label="Pending shipments" value={fmt(s.filter(r=>r.status!=='Delivered').length)} caption={s.filter(r=>['Exception','Delayed'].includes(r.status)).length+' exceptions or delays'} icon="PackageOpen" color="blue" onClick={()=>go('shipments')}/>
  </div>
  <div className="dashboard-grid">
   <section className="panel chart-panel"><div className="panel-head"><div><h2>Production performance</h2><p>Planned vs. actual output by manufacturing site</p></div><button className="text-btn" onClick={()=>go('work-orders')}>View orders <Icon name="ArrowUpRight" size={15}/></button></div><div className="legend"><span><i style={{background:'#b8ded8'}}/> Planned</span><span><i style={{background:'#167d73'}}/> Actual</span></div>{chart.length?<div className="chart-box"><ResponsiveContainer width="100%" height="100%"><BarChart data={chart} barGap={5} barCategoryGap="30%" margin={{top:4,right:12,left:-12,bottom:0}}><CartesianGrid stroke="#e8edf1" vertical={false}/><XAxis dataKey="site" axisLine={false} tickLine={false} tick={{fontSize:12,fill:'#687888'}}/><YAxis axisLine={false} tickLine={false} tick={{fontSize:11,fill:'#687888'}}/><Tooltip cursor={{fill:'#edf4f2'}}/><Bar dataKey="Planned" fill="#b8ded8" radius={[5,5,0,0]}/><Bar dataKey="Actual" fill="#167d73" radius={[5,5,0,0]}/></BarChart></ResponsiveContainer></div>:<Empty title="No production data" message="Create work orders to see output."/>}</section>
   <section className="panel health-panel"><div className="panel-head"><div><h2>Project health</h2><p>Current portfolio status</p></div><button className="icon-btn" aria-label="View projects" onClick={()=>go('projects')}><Icon name="ArrowUpRight"/></button></div>{p.length?<><div className="donut"><ResponsiveContainer><PieChart><Pie data={counts} dataKey="value" innerRadius={62} outerRadius={84} paddingAngle={3} startAngle={90} endAngle={-270} stroke="none">{counts.map(c=><Cell key={c.name} fill={c.color}/>)}</Pie><Tooltip/></PieChart></ResponsiveContainer><div className="donut-center"><strong>{p.length}</strong><span>Total projects</span></div></div><div className="health-legend">{counts.map(c=><div key={c.name}><span><i style={{background:c.color}}/>{c.name}</span><strong>{c.value}</strong><small>{p.length?Math.round(c.value/p.length*100):0}%</small></div>)}</div></>:<Empty title="No projects"/>}</section>
  </div>
  <div className="dashboard-grid lower">
   <section className="panel"><div className="panel-head"><div><h2>Project portfolio</h2><p>Recently updated programs and projects</p></div><button className="text-btn" onClick={()=>go('projects')}>All projects <Icon name="ArrowRight" size={15}/></button></div>{p.length?<div className="table-scroll"><table><thead><tr><th>Project</th><th>Stage</th><th>Progress</th><th>Health</th></tr></thead><tbody>{p.slice(0,5).map(r=><tr key={r._id} onClick={()=>go('projects',r._id)} tabIndex={0} onKeyDown={e=>e.key==='Enter'&&go('projects',r._id)}><td><strong>{r.title}</strong><small>{r.code} · {r.customer}</small></td><td>{r.stage}</td><td><Progress value={r.progress}/></td><td><Badge value={r.health}/></td></tr>)}</tbody></table></div>:<Empty/>}</section>
   <section className="panel"><div className="panel-head"><div><h2>Needs attention</h2><p>Operational risks and exceptions</p></div><button className="text-btn" onClick={()=>nav('/notifications')}>View all</button></div>{risks.length?<div className="alerts">{risks.slice(0,5).map(n=><button key={n.key} className="alert-row" onClick={()=>go(n.module,n.recordId)}><div className={'alert-icon '+(n.severity==='high'?'red':'amber')}><Icon name={n.severity==='high'?'AlertOctagon':'AlertTriangle'} size={17}/></div><span><strong>{n.title}</strong><small>{n.code} · {n.detail}</small></span><Icon name="ChevronRight" size={15}/></button>)}</div>:<Empty title="All clear" message="No current exceptions."/>}</section>
  </div>
  <section className="panel activity"><div className="panel-head"><div><h2>Recent activity</h2><p>Auditable changes across your workspace</p></div></div>{(snapshot.history||[]).filter(r=>!customer||r.customer===customer).slice(0,5).map(r=><div key={r._id} className="activity-row"><div className="activity-icon"><Icon name="History" size={16}/></div><span><strong>{r.action} · {r.code}</strong><small>{r.summary} by {r.actor}</small></span><time>{dateFmt(r.at)}</time></div>)}</section>
 </>;
}
export function ModuleInsights({id,rows}){
 const [key,setKey]=useState('');
 if(id==='measurements'&&rows.length){
  const keys=[...new Set(rows.map(r=>r.projectCode+'|'+r.characteristic))];
  const selected=keys.includes(key)?key:keys[0];
  const values=rows.filter(r=>r.projectCode+'|'+r.characteristic===selected).slice().sort((a,b)=>a.date.localeCompare(b.date));
  const n=values.length,mean=sum(values,'value')/n,sd=n>1?Math.sqrt(values.reduce((s,r)=>s+(r.value-mean)**2,0)/(n-1)):0;
  const {lsl,usl}=values[0];const comparable=values.every(r=>r.lsl===lsl&&r.usl===usl);const cp=sd&&comparable?(usl-lsl)/(6*sd):null;const cpk=sd&&comparable?Math.min((usl-mean)/(3*sd),(mean-lsl)/(3*sd)):null;
  return <section className="panel insight"><div className="panel-head"><div><h2>Measurement control view</h2><p>Exploratory individual measurements · mean and ±3 sample SD (not validated SPC)</p></div><select value={selected} onChange={e=>setKey(e.target.value)}>{keys.map(k=><option key={k} value={k}>{k.replace('|',' · ')}</option>)}</select></div><div className="insight-metrics"><span>Samples <b>{n}</b></span><span>Cp <b>{cp===null?'—':cp.toFixed(2)}</b></span><span>Cpk <b>{cpk===null?'—':cpk.toFixed(2)}</b></span><span>Outside limits <b>{values.filter(r=>r.value<r.lsl||r.value>r.usl).length}</b></span></div><div className="chart-box"><ResponsiveContainer><LineChart data={values}><CartesianGrid stroke="#e8edf1"/><XAxis dataKey="date" tick={{fontSize:10}}/><YAxis domain={['auto','auto']}/><Tooltip/><ReferenceLine y={mean} stroke="#167d73" strokeDasharray="4 4"/><ReferenceLine y={mean+3*sd} stroke="#e35f5e" strokeDasharray="4 4"/><ReferenceLine y={mean-3*sd} stroke="#e35f5e" strokeDasharray="4 4"/><Line type="monotone" dataKey="value" stroke="#167d73" strokeWidth={2}/></LineChart></ResponsiveContainer></div></section>;
 }
 if(id==='milestones'&&rows.length){
  const valid=rows.filter(r=>r.startDate&&r.dueDate);if(!valid.length)return null;
  const dates=valid.flatMap(r=>[new Date(r.startDate).getTime(),new Date(r.dueDate).getTime(),...(r.actualDate?[new Date(r.actualDate).getTime()]:[])]),min=Math.min(...dates),max=Math.max(min+86400000,...dates);
  return <section className="panel insight"><div className="panel-head"><div><h2>Milestone schedule</h2><p>{dateFmt(new Date(min).toISOString())} — {dateFmt(new Date(max).toISOString())} · planned bars, actual completion markers</p></div></div><div className="gantt">{valid.slice(0,15).map(r=><div className="gantt-row" key={r._id}><span title={r.title}>{r.title}<small>{r.projectCode} {r.critical==='Yes'?'· Critical':''}</small></span><div className="gantt-track"><i style={{left:((Date.parse(r.startDate)-min)/(max-min)*100)+'%',width:Math.max(1,(Date.parse(r.dueDate)-Date.parse(r.startDate))/(max-min)*100)+'%',background:r.critical==='Yes'?'#e35f5e':'#2e9a8e'}}/>{r.actualDate&&<b title={'Actual: '+r.actualDate} style={{left:((Date.parse(r.actualDate)-min)/(max-min)*100)+'%'}}/>}</div></div>)}</div></section>;
 }
 if(id==='inspections'&&rows.length){
  const chart=[...new Set(rows.map(r=>r.defectMode||'Other'))].map(mode=>({mode,Defects:sum(rows.filter(r=>(r.defectMode||'Other')===mode),'defects')})).sort((a,b)=>b.Defects-a.Defects);
  return <section className="panel insight"><div className="panel-head"><div><h2>Defect modes</h2><p>Defect counts by mode, highest first</p></div></div><div className="chart-box"><ResponsiveContainer><BarChart data={chart}><CartesianGrid stroke="#e8edf1" vertical={false}/><XAxis dataKey="mode" tick={{fontSize:11}}/><YAxis/><Tooltip/><Bar dataKey="Defects" fill="#167d73" radius={[4,4,0,0]}/></BarChart></ResponsiveContainer></div></section>;
 }
 return null;
}
