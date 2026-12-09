import { useCallback,useEffect,useState } from 'react';
import { Activity,RefreshCw } from 'lucide-react';
import { apiRequest } from '../services/api.js';

export default function IntentSignalsPage({token}){
 const [companies,setCompanies]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState('');
 const load=useCallback(async()=>{setLoading(true);setError('');try{const result=await apiRequest('/companies?limit=100',{token});setCompanies((result.data||[]).sort((a,b)=>(b.intentScore||0)-(a.intentScore||0)));}catch(e){setError(e.message);}finally{setLoading(false);}},[token]);
 useEffect(()=>{load();},[load]);
 return <section className="data-page"><div className="page-heading"><div><span className="page-kicker">BUYING SIGNALS</span><h2>Intent signals</h2><p>Prioritize accounts using consented website activity and explainable scoring.</p></div><button className="icon-action" onClick={load} title="Refresh"><RefreshCw size={16}/></button></div>
 <div className="intent-summary"><div><span>High intent</span><strong>{companies.filter(c=>c.intentBand==='High').length}</strong><small>Score 70–100</small></div><div><span>Medium intent</span><strong>{companies.filter(c=>c.intentBand==='Medium').length}</strong><small>Score 40–69</small></div><div><span>Low intent</span><strong>{companies.filter(c=>!c.intentBand||c.intentBand==='Low').length}</strong><small>Score 0–39</small></div></div>
 {error&&<div className="inline-error">{error}</div>}<div className="data-table-wrap"><table className="data-table"><thead><tr><th>Account</th><th>Intent score</th><th>Intent band</th><th>Lifecycle</th><th>Last updated</th></tr></thead><tbody>{loading?<tr><td colSpan="5" className="table-empty">Loading intent scores…</td></tr>:companies.length===0?<tr><td colSpan="5" className="table-empty"><Activity size={22}/><strong>No account signals yet</strong><span>Add accounts and enable consent-based activity tracking to start calculating intent.</span></td></tr>:companies.map(c=><tr key={c._id}><td><strong>{c.name}</strong><small>{c.domain||'No domain added'}</small></td><td><div className="score-cell"><strong>{c.intentScore||0}/100</strong><div className="score-track"><i style={{width:(c.intentScore||0)+'%'}}/></div></div></td><td><span className={`intent-pill ${(c.intentBand||'Low').toLowerCase()}`}>{c.intentBand||'Low'}</span></td><td>{c.lifecycle||'Prospect'}</td><td>{new Date(c.updatedAt).toLocaleDateString('en-IN')}</td></tr>)}</tbody></table></div>
 <p className="intent-note">Scoring is server-controlled: homepage +5 · product +10 · pricing +20 · brochure +15 · contact +30 · repeat visit +10. Scores are capped at 100.</p>
 </section>;
}
