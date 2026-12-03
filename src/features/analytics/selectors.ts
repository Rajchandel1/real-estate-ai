import {actualLeads} from '@/lib/lead-kinds';
import type {Workspace} from '@/lib/types';
export function metrics(db:Workspace){const leads=actualLeads(db.leads);return {active:db.properties.filter(p=>p.status==='Active').length,newLeads:leads.filter(l=>l.status==='New').length,qualified:leads.filter(l=>['Qualified','Visit booked'].includes(l.status)).length,visits:db.visits.filter(v=>['Requested','Confirmed'].includes(v.status)).length}}
