import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {loadServer} from './helpers/load-server';
import {PublicFormError,formUnavailable,submissionErrorMessage} from '../src/lib/public-form-error';
import {requirementSchema,requirementNotes,requirementBudget} from '../src/lib/requirements';
import {slugSchema,phoneSchema,daySchema,timeSchema,visitIsFuture,leadSchema,visitSchema} from '../src/lib/validation';
import {PUBLIC_AGENCY_AVAILABLE,PUBLIC_LISTING_AVAILABLE} from '../src/lib/platform-visibility';
import {fromRow,upsertRecord,readRecords} from '../src/lib/records';
const silent={console:{...console,error(){}}};
const requirement={purpose:'sale',category:'Residential',propertyType:'apartment',size:'2 BHK',location:'Baner',budgetMin:5000000,budgetMax:7500000,loan:'No',possession:'Ready to move / resale',notes:'Near a school',reference:'Other'};
const input={slug:'test-agency',name:'Test Buyer',phone:'9876543210',email:'',notes:'',mode:'enquiry',requirement,submissionId:'00000000-0000-4000-8000-000000000011',captchaToken:'fixture-token',consent:true};
const env={NODE_ENV:'production',RATE_LIMIT_SECRET:'fixture-only-fingerprint-key',TURNSTILE_SECRET_KEY:'fixture-only-turnstile-key',NEXT_PUBLIC_TURNSTILE_SITE_KEY:'fixture-only-site-key',APP_ORIGIN:'https://example.test'};
const rate=(configuration:Record<string,string|undefined>)=>loadServer('src/lib/rate-limit.ts',{'next/headers':{headers:async()=>new Headers()},'./public-form-error':{PublicFormError,formUnavailable}},configuration,{...silent,fetch:async()=>Response.json({success:true,hostname:'example.test'})});
function action(pool:unknown,limits:Record<string,unknown>,refresh:()=>void=()=>{}){
 return loadServer('src/app/actions/enquiries.ts',{'@/lib/db':{pool},'@/lib/public-form-error':{PublicFormError},'@/lib/requirements':{requirementSchema,requirementNotes,requirementBudget},'@/lib/validation':{slugSchema,phoneSchema,daySchema,timeSchema,visitIsFuture,leadSchema,visitSchema},'@/lib/platform-visibility':{PUBLIC_AGENCY_AVAILABLE,PUBLIC_LISTING_AVAILABLE},'@/lib/records':{fromRow,upsertRecord},'@/lib/rate-limit':limits,'next/cache':{revalidatePath:refresh}},{},silent).submitBuyerEnquiry;
}
test('production without optional keys reaches the database and failures stay safe',async()=>{
 let connections=0;const pool={connect(){connections++;throw Error('Internal database credential details')}};
 const blocked=action(pool,rate({NODE_ENV:'production'}));
 const config=await blocked(input);assert.equal(config.ok,false);assert.equal(config.code,'SUBMISSION_FAILED');assert.equal(connections,1);
 const invalid=await blocked({...input,name:' '});assert.equal(invalid.code,'VALIDATION');assert.equal(connections,1);
 const connection=await action(pool,rate(env))(input);assert.equal(connection.code,'SUBMISSION_FAILED');assert.equal(connections,2);assert.doesNotMatch(connection.error,/credential|Server Components/);assert.ok(connection.reference);
 const missingCaptcha=rate({NODE_ENV:'production',RATE_LIMIT_SECRET:'fixture'});await missingCaptcha.verifyCaptcha('');await assert.rejects(()=>rate(env).verifyCaptcha(''),(e:unknown)=>e instanceof PublicFormError&&e.code==='CAPTCHA_REQUIRED');
 assert.doesNotMatch(submissionErrorMessage(Error('An error occurred in the Server Components render. A digest property is included.')),/Server Components|digest/);
});

test('a rollback failure cannot replace a useful enquiry error and the connection is released',async()=>{
 let releases=0;
 const c={query:async(sql:string)=>{if(sql==='ROLLBACK')throw Error('Rollback connection lost');if(sql.includes('a.timezone'))return {rows:[{id:'agency',timezone:'Asia/Kolkata'}],rowCount:1};if(sql.includes('for update'))return {rows:[{id:'agency'}],rowCount:1};if(sql.includes('count(*)'))return {rows:[{total:'0'}],rowCount:1};return {rows:[],rowCount:0}},release(){releases++}};
 const result=await action({connect:async()=>c},{requestFingerprint:async()=>'fingerprint',consumeLimit:async()=>{},verifyCaptcha:async()=>{}})({...input,propertyId:'missing-property'});
 assert.equal(result.code,'PROPERTY_UNAVAILABLE');assert.equal(releases,1);
});

test('production Buy and Rent submissions save to broker leads without CAPTCHA or extra keys',async()=>{
 const db=new PGlite();try{
 await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql as $$ select null::uuid $$;create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);`);
 for(const file of ['20261030045413_neutral_crm.sql','20261201090000_property_gallery.sql','20261201110000_platform_admin.sql','20261201150000_company_slugs.sql','20261203120000_requirements_inbox.sql'])await db.exec(await readFile('supabase/migrations/'+file,'utf8'));
 const agency='00000000-0000-4000-8000-000000000001';await db.query("insert into agencies(id,slug) values($1,'test-agency')",[agency]);await db.query("insert into agency_slug_claims(slug,agency_id) values('test-agency',$1)",[agency]);
 let released=0;const c={query:async(sql:string,args?:unknown[])=>{const r=await db.query(sql,args);return {...r,rowCount:r.rows.length||r.affectedRows||0}},release(){released++}};
 const submit=action({connect:async()=>c},rate({NODE_ENV:'production',DATABASE_URL:'fixture-private-database-credential'}),()=>{throw Error('Refresh failed after commit')});
 const withoutCaptcha={...input,captchaToken:''};const first=await submit(withoutCaptcha);assert.equal(first.ok,true,JSON.stringify(first));const duplicate=await submit(withoutCaptcha);assert.equal(duplicate.ok,true);assert.equal(duplicate.duplicate,true);
 const rental={...withoutCaptcha,name:'Rental Buyer',phone:'9876543211',submissionId:'00000000-0000-4000-8000-000000000012',requirement:{...requirement,purpose:'rent',household:'Family',members:3,occupation:'Job',possession:'Next month',budgetMin:20000,budgetMax:30000}};
 assert.equal((await submit(rental)).ok,true);
 const leads=await db.query<{phone:string;purpose:string;budget:string;notes:string}>('select phone,purpose,budget,notes from leads order by phone');assert.equal(leads.rows.length,2);assert.equal(leads.rows[0].purpose,'sale');assert.match(leads.rows[0].notes,/Near a school/);assert.equal(leads.rows[1].purpose,'rent');assert.match(leads.rows[1].notes,/Members: 3/);assert.match(leads.rows[1].budget,/month/);assert.equal(released,3);const crm=await readRecords(c as any,agency);assert.equal(crm.leads.length,2);assert.ok(crm.leads.some(l=>l.name==='Rental Buyer'&&l.purpose==='rent'));
 const repeat={...withoutCaptcha,submissionId:'00000000-0000-4000-8000-000000000013',requirement:{...requirement,budgetMin:100,budgetMax:979}};assert.equal((await submit(repeat)).ok,true);
 const original=await db.query<{budget:string;requirement:{budgetMax:number}}>('select budget,requirement from leads where kind=$2 and phone=$1 order by created_at',[input.phone,'requirement']);assert.equal(original.rows.length,2);assert.equal(original.rows[0].requirement.budgetMax,7500000);assert.equal(original.rows[1].requirement.budgetMax,979);
 assert.equal((await submit({...withoutCaptcha,requirement:undefined,submissionId:'00000000-0000-4000-8000-000000000014',notes:'Actual property enquiry'})).ok,true);const separated=await readRecords(c as any,agency);assert.equal(separated.leads.filter(l=>l.kind==='lead').length,1);assert.equal(separated.leads.filter(l=>l.kind==='requirement').length,3);

 }finally{await db.close()}
});
