import test from 'node:test';
import assert from 'node:assert/strict';
import {requirementSchema,requirementNotes} from '../src/lib/requirements';
import {renderUI} from './helpers/render-ui';
import {seedWorkspace} from '../src/lib/seed';
const buy={purpose:'sale',category:'Residential',propertyType:'apartment',size:'2 BHK',location:'Baner',budgetMin:5000000,budgetMax:7500000,loan:'Already approved',possession:'Ready to move / resale',notes:'Near school',reference:'Person referral'};
test('requirements validate budget and conditional tenant details',()=>{
 const parsed=requirementSchema.parse(buy);assert.match(requirementNotes(parsed),/50,00,000/);assert.match(requirementNotes(parsed),/Already approved/);
 assert.equal(requirementSchema.safeParse({...buy,budgetMin:8000000}).success,false);
 assert.equal(requirementSchema.safeParse({...buy,purpose:'rent'}).success,false);
 const rent=requirementSchema.parse({...buy,purpose:'rent',household:'Family',members:3,occupation:'Job',possession:'Next month',budgetMin:20000,budgetMax:30000});assert.match(requirementNotes(rent),/Members: 3/);assert.match(requirementNotes(rent),/month/);assert.doesNotMatch(requirementNotes(rent),/Loan:/);
});
test('customer requirement form and agency toggle render',()=>{
 const w=seedWorkspace();const html=renderUI('src/components/requirement-form.tsx','RequirementForm',{onClose(){},onDone(){}},w);
 for(const field of ['Full name','Mobile number','Size / BHK','Preferred location','Loan requirement','Possession time','Send requirements'])assert.ok(html.includes(field),field);
 assert.match(html,/type="checkbox"[^>]*checked/);
 const settings=renderUI('src/components/brand-settings.tsx','BrandSettings',{openBackup(){},exportBackup(){}},w);assert.ok(settings.includes('Show requirement form when a customer arrives'));
});
