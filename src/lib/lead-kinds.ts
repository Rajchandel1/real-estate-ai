import type {Lead} from './types';
export function isRequirementLead(lead:Lead){return lead.kind!==undefined?lead.kind==='requirement':lead.source==='Website'&&lead.notes.startsWith('CUSTOMER REQUIREMENT\n')}
export const actualLeads=(leads:Lead[])=>leads.filter(l=>!isRequirementLead(l));
export const requirementLeads=(leads:Lead[])=>leads.filter(isRequirementLead);
