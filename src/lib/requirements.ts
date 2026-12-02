import {z} from 'zod';
const text=(max:number)=>z.string().trim().max(max);
export const requirementSchema=z.object({
 purpose:z.enum(['sale','rent']),category:z.enum(['Residential','Commercial']),
 propertyType:z.enum(['apartment','villa','plot','commercial']),size:text(80),location:text(150).min(1),
 budgetMin:z.number().finite().nonnegative().max(1e12),budgetMax:z.number().finite().positive().max(1e12),
 loan:z.enum(['Yes','No','Already approved']).optional(),possession:text(100).min(1),
 household:z.enum(['Family','Bachelors']).optional(),members:z.number().int().min(1).max(100).optional(),
 occupation:text(100).optional(),notes:text(1000),reference:z.enum(['WhatsApp','Facebook','Instagram','Person referral','Other']),
}).strict().superRefine((r,c)=>{if(r.budgetMin>r.budgetMax)c.addIssue({code:'custom',message:'Maximum budget must be at least the minimum budget'});if(r.purpose==='sale'&&!r.loan)c.addIssue({code:'custom',message:'Select your loan requirement'});if(r.purpose==='rent'&&(!r.household||!r.members||!r.occupation))c.addIssue({code:'custom',message:'Complete the tenant details'})});
export type BuyerRequirement=z.infer<typeof requirementSchema>;
export const requirementBudget=(r:BuyerRequirement)=>`${new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(r.budgetMin)} – ${new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(r.budgetMax)}${r.purpose==='rent'?' / month':''}`;
export function requirementNotes(r:BuyerRequirement){return [
 'CUSTOMER REQUIREMENT',`Looking to: ${r.purpose==='sale'?'Buy':'Rent'}`,`Category: ${r.category}`,`Property: ${{apartment:'Flat',villa:'Bungalow',plot:'Plot',commercial:'Commercial'}[r.propertyType]}`,
 `Size / BHK: ${r.size||'Flexible'}`,`Location: ${r.location}`,`Budget: ${requirementBudget(r)}`,`Possession: ${r.possession}`,
 ...(r.purpose==='sale'?[`Loan: ${r.loan}`]:[`Household: ${r.household}`,`Members: ${r.members}`,`Occupation: ${r.occupation}`]),
 `Reference: ${r.reference}`,`Special requirements: ${r.notes||'None'}`,
].join('\n')}
