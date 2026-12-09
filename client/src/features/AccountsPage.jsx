import { useCallback, useEffect, useState } from 'react';
import { Building2, Plus, Search, RefreshCw } from 'lucide-react';
import { apiRequest } from '../services/api.js';

export default function AccountsPage({token}) {
  const [items,setItems]=useState([]);
  const [query,setQuery]=useState('');
  const [showForm,setShowForm]=useState(false);
  const [form,setForm]=useState({name:'',domain:'',industry:'Software',location:'',website:''});
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [saving,setSaving]=useState(false);

  const load=useCallback(async()=>{
    setLoading(true);setError('');
    try{const result=await apiRequest(`/companies?q=${encodeURIComponent(query)}&limit=50`,{token});setItems(result.data||[]);}
    catch(err){setError(err.message);}
    finally{setLoading(false);}
  },[token,query]);
  useEffect(()=>{load();},[load]);

  async function submit(event){
    event.preventDefault();setSaving(true);setError('');
    try{await apiRequest('/companies',{token,method:'POST',body:JSON.stringify(form)});setForm({name:'',domain:'',industry:'Software',location:'',website:''});setShowForm(false);await load();}
    catch(err){setError(err.message);}
    finally{setSaving(false);}
  }

  return <section className="data-page">
    <div className="page-heading"><div><span className="page-kicker">ACCOUNT INTELLIGENCE</span><h2>Companies & accounts</h2><p>Build and manage your target account list.</p></div><button className="primary-action" onClick={()=>setShowForm(v=>!v)}><Plus size={16}/>Add company</button></div>
    {showForm&&<form className="data-form" onSubmit={submit}><div className="form-title">Create company account</div><div className="form-grid"><label>Company name<input required minLength="2" value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="e.g. Shree Jewels"/></label><label>Website domain<input value={form.domain} onChange={e=>setForm({...form,domain:e.target.value})} placeholder="example.com"/></label><label>Industry<input value={form.industry} onChange={e=>setForm({...form,industry:e.target.value})}/></label><label>Location<input value={form.location} onChange={e=>setForm({...form,location:e.target.value})} placeholder="City, Country"/></label><label>Website<input value={form.website} onChange={e=>setForm({...form,website:e.target.value})} placeholder="https://example.com"/></label></div><div className="form-actions"><button type="button" className="secondary-action" onClick={()=>setShowForm(false)}>Cancel</button><button className="primary-action" disabled={saving}>{saving?'Saving…':'Save company'}</button></div></form>}
    <div className="table-toolbar"><div className="search-field"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search companies"/></div><button className="icon-action" onClick={load} title="Refresh"><RefreshCw size={16}/></button><span className="record-count">{items.length} accounts</span></div>
    {error&&<div className="inline-error">{error}</div>}
    <div className="data-table-wrap"><table className="data-table"><thead><tr><th>Company</th><th>Industry</th><th>Location</th><th>Intent</th><th>Lifecycle</th><th>Owner</th></tr></thead><tbody>{loading?<tr><td colSpan="6" className="table-empty">Loading accounts…</td></tr>:items.length===0?<tr><td colSpan="6" className="table-empty"><Building2 size={22}/><strong>No accounts yet</strong><span>Add your first company to start building your target account list.</span></td></tr>:items.map(item=><tr key={item._id}><td><strong>{item.name}</strong><small>{item.domain||item.website||'No domain added'}</small></td><td>{item.industry||'—'}</td><td>{item.location||'—'}</td><td><span className={`intent-pill ${(item.intentBand||'Low').toLowerCase()}`}>{item.intentBand||'Low'} · {item.intentScore||0}</span></td><td>{item.lifecycle||'Prospect'}</td><td>{item.ownerId?.name||'You'}</td></tr>)}</tbody></table></div>
  </section>;
}
