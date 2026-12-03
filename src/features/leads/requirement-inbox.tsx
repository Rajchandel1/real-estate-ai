'use client';
import {useWorkspace} from '@/store/workspace';
import {requirementLeads} from '@/lib/lead-kinds';
import {requirementBudget} from '@/lib/requirements';
import {Empty} from '@/components/ui';
import {leadStatuses} from './lead-details';
import type {LeadStatus} from '@/lib/types';
const types:Record<string,string>={apartment:'Flat',villa:'Bungalow',plot:'Plot',commercial:'Commercial'};
export function RequirementInbox({status,onOpen}:{status:string;onOpen:(id:string)=>void}){
 const {db,mutate}=useWorkspace(),items=requirementLeads(db.leads).filter(l=>status==='All'||l.status===status);
 return <div className="table-scroll"><table><thead><tr><th>Customer</th><th>Looking for</th><th>Location / size</th><th>Submitted budget</th><th>Stage</th><th>Received</th><th/></tr></thead><tbody>{items.map(l=><tr key={l.id}><td><b>{l.name}</b><small><a href={'tel:'+l.phone.replace(/[^+\d]/g,'')}>{l.phone}</a></small></td><td><b>{l.purpose==='rent'?'Rent':'Buy'} · {types[l.type]||l.type}</b><small>{l.requirement?.category||'Customer requirement'}</small></td><td>{l.location}<small>{l.requirement?.size||l.bhk}</small></td><td>{l.requirement?requirementBudget(l.requirement):l.budget||'Not provided'}</td><td><select aria-label={'Requirement stage for '+l.name} value={l.status} onChange={e=>{const stage=e.target.value as LeadStatus;mutate(w=>({...w,leads:w.leads.map(x=>x.id===l.id?{...x,status:stage}:x)}))}}>{leadStatuses.map(s=><option key={s}>{s}</option>)}</select></td><td>{new Date(l.createdAt).toLocaleDateString('en-IN')}</td><td><button className="text-button" onClick={()=>onOpen(l.id)}>View requirement →</button></td></tr>)}</tbody></table>{!items.length&&<Empty title="No requirements yet" sub="Customer requirement forms appear here, separately from property enquiries."/>}</div>;
}
