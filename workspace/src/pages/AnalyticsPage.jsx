import { useCallback,useEffect,useState } from 'react';
import { ChartNoAxesCombined,RefreshCw } from 'lucide-react';
import { apiRequest } from '../lib/api.js';

const money=value=>Number(value||0).toLocaleString('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0});
export default function AnalyticsPage({token,role}){
 const [overview,setOverview]=useState(null),[pipeline,setPipeline]=useState([]),[campaigns,setCampaigns]=useState([]);
 const [loading,setLoading]=useState(true),[error,setError]=useState('');
 const load=useCallback(async()=>{
  setLoading(true);setError('');
  try{
   const overviewPromise=apiRequest('/analytics/overview',{token});
   const pipelinePromise=['Admin','Sales Manager','Sales Representative'].includes(role)?apiRequest('/analytics/pipeline',{token}):Promise.resolve({data:[]});
   const campaignPromise=['Admin','Marketing Manager'].includes(role)?apiRequest('/analytics/campaigns',{token}):Promise.resolve({data:[]});
   const [o,p,c]=await Promise.all([overviewPromise,pipelinePromise,campaignPromise]);
   setOverview(o.data);setPipeline(p.data||[]);setCampaigns(c.data||[]);
  }catch(e){setError(e.message);}finally{setLoading(false);}
 },[token,role]);
 useEffect(()=>{load();},[load]);
 const maxCount=Math.max(1,...pipeline.map(x=>x.count));
 const metrics=[['Target accounts',overview?.totalAccounts??'—','Companies in your scope'],['High-intent accounts',overview?.highIntentAccounts??'—','Intent score 70+'],['Active leads',overview?.activeLeads??'—','Open pipeline'],['Pipeline value',overview?money(overview.pipelineValue):'—','Estimated open value'],['Active campaigns',overview?.activeCampaigns??'—','Currently running'],['Overdue tasks',overview?.overdueTasks??'—','Require follow-up']];
 return <section className="data-page"><div className="page-heading"><div><span className="page-kicker">BUSINESS PERFORMANCE</span><h2>Analytics</h2><p>Measure account engagement, pipeline health and execution.</p></div><button className="icon-action" onClick={load} title="Refresh"><RefreshCw size={16}/></button></div>
 {error&&<div className="inline-error">{error}</div>}
 <div className="analytics-grid">{metrics.map(([label,value,note])=><article className="analytics-card" key={label}><span>{label}</span><strong>{loading?'…':value}</strong><small>{note}</small></article>)}</div>
 {['Admin','Sales Manager','Sales Representative'].includes(role)&&<section className="analytics-panel"><div className="analytics-panel-head"><div><h3>Sales pipeline</h3><p>Lead count by current stage</p></div><span>Estimated value shown in INR</span></div>{pipeline.length===0?<div className="analytics-empty">No lead pipeline data is available yet.</div>:pipeline.map(item=><div className="pipeline-row" key={item.status}><div><strong>{item.status}</strong><small>{item.count} leads · {money(item.estimatedValue)}</small></div><div className="pipeline-bar"><i style={{width:(item.count/maxCount*100)+'%'}}/></div></div>)}</section>}
 {['Admin','Marketing Manager'].includes(role)&&<section className="analytics-panel"><div className="analytics-panel-head"><div><h3>Campaign performance</h3><p>Account engagement by campaign</p></div></div><div className="data-table-wrap"><table className="data-table"><thead><tr><th>Campaign</th><th>Status</th><th>Targeted</th><th>Engaged</th><th>Responses</th><th>Converted</th></tr></thead><tbody>{campaigns.length===0?<tr><td colSpan="6" className="table-empty"><ChartNoAxesCombined size={22}/><strong>No campaign data</strong><span>Create a campaign and add target accounts.</span></td></tr>:campaigns.map(item=><tr key={item.campaign._id}><td><strong>{item.campaign.name}</strong><small>{item.campaign.channel}</small></td><td>{item.campaign.status}</td><td>{item.accounts.Targeted||0}</td><td>{item.accounts.Engaged||0}</td><td>{item.accounts.Responded||0}</td><td>{item.accounts.Converted||0}</td></tr>)}</tbody></table></div></section>}
 </section>;
}
