import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
import {seedWorkspace} from '../src/lib/seed';
import {renderUI} from './helpers/render-ui';
import {actualLeads,requirementLeads} from '../src/lib/lead-kinds';
import {requirementNotes,requirementBudget,type BuyerRequirement} from '../src/lib/requirements';
const requirement:BuyerRequirement={purpose:'sale',category:'Residential',propertyType:'apartment',size:'2 BHK',location:'Baner',budgetMin:100,budgetMax:1000,loan:'No',possession:'Ready to move / resale',notes:'Near school',reference:'Other'};
test('requirements stay out of the normal CRM table and have their own full-detail inbox',()=>{
 const w=seedWorkspace();w.leads.push({...w.leads[0],id:'req1',kind:'requirement',name:'Requirement Customer',budget:requirementBudget(requirement),notes:requirementNotes(requirement),requirement});
 assert.equal(actualLeads(w.leads).length,5);assert.equal(requirementLeads(w.leads).length,1);
 const leads=renderUI('src/components/crm.tsx','CRM',{section:'leads'},w);assert.ok(!leads.includes('Requirement Customer'));assert.ok(leads.includes('Requirements ('));assert.ok(leads.includes('Aarav Shah'));
 const requirements=renderUI('src/components/crm.tsx','CRM',{section:'leads',initialLeadView:'requirements'},w);assert.ok(requirements.includes('Requirement Customer'));assert.ok(!requirements.includes('Aarav Shah'));assert.ok(requirements.includes('1,000'));assert.ok(requirements.includes('View requirement'));
 const details=renderUI('src/features/leads/lead-details.tsx','LeadDetails',{leadId:'req1',onClose(){},onEdit(){}},w);assert.ok(details.includes('Requirement details'));assert.ok(details.includes('Maximum budget'));assert.ok(!details.includes('Edit details'));
});
test('legacy merged submissions are split using their original budget lines without changing actual leads',async()=>{
 const db=new PGlite();try{
 await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);`);
 await db.exec(await readFile('supabase/migrations/20261030045413_neutral_crm.sql','utf8'));
 const agency='00000000-0000-4000-8000-000000000001';await db.query("insert into agencies(id,slug) values($1,'test-agency')",[agency]);
 const history=requirementNotes({...requirement,budgetMin:1000,budgetMax:1000})+'\n'+requirementNotes({...requirement,budgetMin:100,budgetMax:979});
 await db.query("insert into leads(id,agency_id,name,phone,status,source,purpose,budget,location,type,bhk,notes) values('old',$1,'Buyer','9876543210','New','Website','sale','100 - 979','Baner','apartment','2',$2),('actual',$1,'Actual lead','9876543210','New','Website','sale','Property enquiry','Baner','apartment','2','Actual property enquiry')",[agency,history]);
 await db.exec(await readFile('supabase/migrations/20261203120000_requirements_inbox.sql','utf8'));
 const rows=await db.query<{id:string;kind:string;budget:string;notes:string}>('select id,kind,budget,notes from leads');assert.equal(rows.rows.length,3);assert.equal(rows.rows.find(r=>r.id==='actual')?.kind,'lead');const requirements=rows.rows.filter(r=>r.kind==='requirement');assert.equal(requirements.length,2);assert.ok(requirements.some(r=>r.budget==='₹1,000 – ₹1,000'));assert.ok(requirements.some(r=>r.budget==='₹100 – ₹979'));assert.equal(requirements.find(r=>r.id==='old')?.budget,'₹100 – ₹979');
 }finally{await db.close()}
});
