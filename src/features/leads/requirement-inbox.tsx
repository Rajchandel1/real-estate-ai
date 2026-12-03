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
 return <div className="table-scroll"><table role="table" className="responsive-table"><thead role="rowgroup"><tr role="row"><th scope="col">Customer</th><th scope="col">Looking for</th><th scope="col">Location / size</th><th scope="col">Submitted budget</th><th scope="col">Stage</th><th scope="col">Received</th><th scope="col">Actions</th></tr></thead><tbody role="rowgroup">{items.map(l=><tr role="row" key={l.id}><td role="cell" data-label="Customer" className="table-primary"><b>{l.name}</b><small><a href={'tel:'+l.phone.replace(/[^+\d]/g,'')}>{l.phone}</a></small></td><td role="cell" data-label="Looking for"><b>{l.purpose==='rent'?'Rent':'Buy'} · {types[l.type]||l.type}</b><small>{l.requirement?.category||'Customer requirement'}</small></td><td role="cell" data-label="Location / size">{l.location}<small>{l.requirement?.size||l.bhk}</small></td><td role="cell" data-label="Submitted budget" className="table-money">{l.requirement?requirementBudget(l.requirement):l.budget||'Not provided'}</td><td role="cell" data-label="Stage"><select aria-label={'Requirement stage for '+l.name} value={l.status} onChange={e=>{const stage=e.target.value as LeadStatus;mutate(w=>({...w,leads:w.leads.map(x=>x.id===l.id?{...x,status:stage}:x)}))}}>{leadStatuses.map(s=><option key={s}>{s}</option>)}</select></td><td role="cell" data-label="Received">{new Date(l.createdAt).toLocaleDateString('en-IN')}</td><td role="cell" data-label="Actions" className="table-actions"><button className="text-button" onClick={()=>onOpen(l.id)}>View requirement →</button></td></tr>)}</tbody></table>{!items.length&&<Empty title="No requirements yet" sub="Customer requirement forms appear here, separately from property enquiries."/>}</div>;
}
