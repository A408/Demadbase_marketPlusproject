import { useCallback,useEffect,useState } from 'react';
import { Megaphone,Plus,Users,RefreshCw } from 'lucide-react';
import { apiRequest } from '../services/api.js';

export default function CampaignsPage({token}){
 const [campaigns,setCampaigns]=useState([]),[companies,setCompanies]=useState([]);
 const [summaries,setSummaries]=useState({});
 const [form,setForm]=useState({name:'',channel:'Email',budget:0,startAt:'',endAt:'',description:''});
 const [showForm,setShowForm]=useState(false),[targetId,setTargetId]=useState(''),[selectedIds,setSelectedIds]=useState([]);
 const [error,setError]=useState(''),[saving,setSaving]=useState(false);
 const load=useCallback(async()=>{
  setError('');
  try{
   const [c,a]=await Promise.all([apiRequest('/campaigns',{token}),apiRequest('/companies?limit=100',{token})]);
   setCampaigns(c.data||[]);setCompanies(a.data||[]);
   const pairs=await Promise.all((c.data||[]).map(async item=>{try{const result=await apiRequest('/campaigns/'+item._id+'/summary',{token});return [item._id,result.data];}catch{return [item._id,null];}}));
   setSummaries(Object.fromEntries(pairs));
  }catch(e){setError(e.message);}
 },[token]);
 useEffect(()=>{load();},[load]);
 async function create(e){
  e.preventDefault();setSaving(true);setError('');
  try{await apiRequest('/campaigns',{token,method:'POST',body:JSON.stringify({...form,budget:Number(form.budget),startAt:form.startAt?new Date(form.startAt).toISOString():null,endAt:form.endAt?new Date(form.endAt).toISOString():null})});setForm({name:'',channel:'Email',budget:0,startAt:'',endAt:'',description:''});setShowForm(false);await load();}
  catch(e){setError(e.message);}finally{setSaving(false);}
 }
 async function targetAccounts(e){
  e.preventDefault();setSaving(true);setError('');
  try{await apiRequest('/campaigns/'+targetId+'/accounts',{token,method:'POST',body:JSON.stringify({companyIds:selectedIds})});setTargetId('');setSelectedIds([]);await load();}
  catch(e){setError(e.message);}finally{setSaving(false);}
 }
 async function changeStatus(id,status){
  setError('');try{await apiRequest('/campaigns/'+id,{token,method:'PATCH',body:JSON.stringify({status})});await load();}catch(e){setError(e.message);}
 }
 return <section className="data-page"><div className="page-heading"><div><span className="page-kicker">ACCOUNT-BASED MARKETING</span><h2>Campaigns</h2><p>Plan campaigns, target accounts and track engagement outcomes.</p></div><button className="primary-action" onClick={()=>setShowForm(v=>!v)}><Plus size={16}/>New campaign</button></div>
 {showForm&&<form className="data-form" onSubmit={create}><div className="form-title">Create campaign</div><div className="form-grid"><label>Campaign name<input required minLength="2" value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="e.g. Jewellery ERP product webinar"/></label><label>Channel<select value={form.channel} onChange={e=>setForm({...form,channel:e.target.value})}>{['Email','LinkedIn','Webinar','Event','Other'].map(v=><option key={v}>{v}</option>)}</select></label><label>Budget (INR)<input type="number" min="0" value={form.budget} onChange={e=>setForm({...form,budget:e.target.value})}/></label><label>Start date<input type="datetime-local" value={form.startAt} onChange={e=>setForm({...form,startAt:e.target.value})}/></label><label>End date<input type="datetime-local" value={form.endAt} onChange={e=>setForm({...form,endAt:e.target.value})}/></label><label>Description<input value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label></div><div className="form-actions"><button type="button" className="secondary-action" onClick={()=>setShowForm(false)}>Cancel</button><button className="primary-action" disabled={saving}>{saving?'Saving…':'Create campaign'}</button></div></form>}
 {targetId&&<form className="data-form" onSubmit={targetAccounts}><div className="form-title">Add target accounts</div><label className="multi-select-label">Select companies (Ctrl/Command to select multiple)<select multiple size="5" value={selectedIds} onChange={e=>setSelectedIds(Array.from(e.target.selectedOptions).map(o=>o.value))}>{companies.map(c=><option key={c._id} value={c._id}>{c.name} · {c.intentBand||'Low'} intent</option>)}</select></label><div className="form-actions"><button type="button" className="secondary-action" onClick={()=>setTargetId('')}>Cancel</button><button className="primary-action" disabled={saving||!selectedIds.length}>{saving?'Adding…':'Add accounts'}</button></div></form>}
 {error&&<div className="inline-error">{error}</div>}
 <div className="campaign-grid">{campaigns.length===0?<div className="module-placeholder"><Megaphone size={25}/><strong>No campaigns created</strong><span>Create a campaign and add target accounts to begin tracking engagement.</span></div>:campaigns.map(c=><article className="campaign-card" key={c._id}><div className="campaign-card-top"><span className="campaign-channel">{c.channel}</span><span className={'campaign-status '+c.status.toLowerCase()}>{c.status}</span></div><h3>{c.name}</h3><p>{c.description||'No campaign description added.'}</p><div className="campaign-metrics"><div><strong>{summaries[c._id]?.totalAccounts??0}</strong><small>Target accounts</small></div><div><strong>{Number(c.budget||0).toLocaleString('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0})}</strong><small>Budget</small></div><div><strong>{summaries[c._id]?.byStatus?.Responded||0}</strong><small>Responses</small></div></div><div className="campaign-card-actions"><button className="secondary-action" onClick={()=>{setTargetId(c._id);setSelectedIds([]);}}><Users size={14}/>Target accounts</button><select value={c.status} onChange={e=>changeStatus(c._id,e.target.value)} aria-label={'Change status for '+c.name}>{['Draft','Planned','Active','Paused','Completed'].map(s=><option key={s}>{s}</option>)}</select></div></article>)}</div>
 <div className="campaign-toolbar"><button className="icon-action" onClick={load} title="Refresh"><RefreshCw size={16}/></button><span>{campaigns.length} campaigns</span></div>
 </section>;
}
