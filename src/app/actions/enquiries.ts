'use server';
import {z} from 'zod';
import type {PoolClient} from 'pg';
import {PublicFormError} from '@/lib/public-form-error';
import {requirementSchema,requirementNotes,requirementBudget} from '@/lib/requirements';
import {createHash,randomUUID} from 'node:crypto';
import {PUBLIC_AGENCY_AVAILABLE,PUBLIC_LISTING_AVAILABLE} from '@/lib/platform-visibility';
import {pool} from '@/lib/db';
import {revalidatePath} from 'next/cache';
import {slugSchema,phoneSchema,daySchema,timeSchema,visitIsFuture,leadSchema,visitSchema} from '@/lib/validation';
import {fromRow,upsertRecord} from '@/lib/records';
import type {Property,Lead} from '@/lib/types';
import {requestFingerprint,consumeLimit,verifyCaptcha} from '@/lib/rate-limit';
const schema=z.object({requirement:requirementSchema.optional(),slug:slugSchema,name:z.string().trim().min(2,'Enter your full name').max(100),phone:phoneSchema,email:z.string().email().max(120).optional().or(z.literal('')),notes:z.string().max(1200),propertyId:z.string().min(1).max(100).optional(),mode:z.enum(['enquiry','visit']),date:daySchema.optional(),time:timeSchema.optional(),submissionId:z.string().uuid(),captchaToken:z.string().max(4096).default(''),consent:z.literal(true)}).strict();
export async function submitBuyerEnquiry(data:z.input<typeof schema>){
 let c:PoolClient|undefined,transactionOpen=false,stage='validation';const reference=randomUUID();
 try{
  const parsed=schema.safeParse(data);if(!parsed.success)return {ok:false as const,code:'VALIDATION',error:parsed.error.issues[0]?.message||'Check your enquiry details'};const d=parsed.data;
  if(d.mode==='visit'&&(!d.propertyId||!d.date||!d.time))throw new PublicFormError('VALIDATION','Select a property, date and time');
  stage='request-fingerprint';const fingerprint=await requestFingerprint();
  stage='database-connection';c=await pool.connect();stage='agency-lookup';
  const agency=await c.query<{id:string;timezone:string}>(`select a.id,a.timezone from public.agency_slug_claims sc join public.agencies a on a.id=sc.agency_id where sc.slug=$1 and ${PUBLIC_AGENCY_AVAILABLE}`,[d.slug]);if(!agency.rows[0])throw new PublicFormError('AGENCY_UNAVAILABLE','Agency not found');const agencyId=agency.rows[0].id;
  const phone=d.phone.replace(/\D/g,''),hash=(v:string)=>createHash('sha256').update(v).digest('hex');
  const requestHash=hash(JSON.stringify({requirement:d.requirement,slug:d.slug,name:d.name,phone,email:d.email||'',notes:d.notes,propertyId:d.propertyId,mode:d.mode,date:d.date,time:d.time}));
  const duplicate=await c.query<{request_hash:string}>('select request_hash from public.public_submissions where agency_id=$1 and id=$2',[agencyId,d.submissionId]);
  if(duplicate.rows[0]){if(duplicate.rows[0].request_hash!==requestHash)throw new PublicFormError('SUBMISSION_CONFLICT','This submission ID was already used');return {ok:true as const,duplicate:true}}
  await consumeLimit(c,'enquiry:ip:'+fingerprint,20);await consumeLimit(c,'enquiry:agency:'+agencyId,200);
  stage='captcha-verification';await verifyCaptcha(d.captchaToken);
  await c.query('BEGIN');transactionOpen=true;stage='save-enquiry';
  const activeAgency=await c.query(`select a.id from public.agencies a where a.id=$1 and ${PUBLIC_AGENCY_AVAILABLE} for update`,[agencyId]);if(!activeAgency.rowCount)throw new PublicFormError('AGENCY_UNAVAILABLE','Agency is unavailable');
  const repeated=await c.query<{request_hash:string}>('select request_hash from public.public_submissions where agency_id=$1 and id=$2',[agencyId,d.submissionId]);
  if(repeated.rows[0]){if(repeated.rows[0].request_hash!==requestHash)throw new PublicFormError('SUBMISSION_CONFLICT','This submission ID was already used');await c.query('COMMIT');transactionOpen=false;return {ok:true,duplicate:true}}
  const phoneHash=hash(agencyId+':'+phone);
  const recent=await c.query<{total:string}>("select count(*)::text total from public.public_submissions where agency_id=$1 and phone_hash=$2 and created_at>now()-interval '10 minutes'",[agencyId,phoneHash]);if(Number(recent.rows[0]?.total)>=4)throw new PublicFormError('RATE_LIMITED','Too many requests. Please try again later.');
  let property:Property|undefined;
  if(d.propertyId){const p=await c.query(`select p.* from public.properties p where p.agency_id=$1 and p.id=$2 and p.status='Active' and ${PUBLIC_LISTING_AVAILABLE}`,[agencyId,d.propertyId]);if(!p.rows[0])throw new PublicFormError('PROPERTY_UNAVAILABLE','Property unavailable');property=fromRow<Property>(p.rows[0])}
  const existing=d.requirement?{rows:[]}:await c.query("select * from public.leads where agency_id=$1 and phone=$2 and kind='lead' order by created_at limit 1",[agencyId,phone]);
  const lead=existing.rows[0]?fromRow<Lead>(existing.rows[0]):{id:randomUUID(),kind:d.requirement?'requirement' as const:'lead' as const,name:d.name,phone,email:d.email||'',status:'New' as const,source:'Website',purpose:property?.purpose||'sale' as const,budget:property?'Property enquiry':'Flexible',location:property?.location||'Any',type:property?.type||'Any',bhk:String(property?.bhk||'Any'),interests:[],notes:'',createdAt:new Date().toISOString()};
  if(d.requirement){lead.requirement=d.requirement;lead.purpose=d.requirement.purpose;lead.budget=requirementBudget(d.requirement);lead.location=d.requirement.location;lead.type=d.requirement.propertyType;lead.bhk=d.requirement.size.slice(0,20);}
  if(property&&!lead.interests.includes(property.id))lead.interests.push(property.id);lead.notes=[lead.notes,d.requirement?requirementNotes(d.requirement):d.notes].filter(Boolean).join('\n').slice(-10000);
  await upsertRecord(c,'leads',agencyId,leadSchema.parse(lead));
  if(d.mode==='visit'){
   if(!visitIsFuture(d.date!,d.time!,agency.rows[0].timezone))throw new PublicFormError('VALIDATION','Choose a future visit time');
   const collision=await c.query("select 1 from public.visits where agency_id=$1 and property_id=$2 and date=$3 and time=$4 and status in ('Requested','Confirmed')",[agencyId,property!.id,d.date,d.time]);if(collision.rowCount)throw new PublicFormError('VISIT_UNAVAILABLE','Visit slot unavailable');
   await upsertRecord(c,'visits',agencyId,visitSchema.parse({id:randomUUID(),leadId:lead.id,propertyId:property!.id,date:d.date,time:d.time,status:'Requested',createdAt:new Date().toISOString()}));
  }
  await c.query('insert into public.public_submissions(agency_id,id,phone_hash,request_hash) values($1,$2,$3,$4)',[agencyId,d.submissionId,phoneHash,requestHash]);
  await c.query('update public.agencies set revision=revision+1,updated_at=now() where id=$1',[agencyId]);
  await c.query("insert into public.audit_events(agency_id,action,details) values($1,'enquiry.received',$2::jsonb)",[agencyId,JSON.stringify({leadId:lead.id,mode:d.mode,consent:true})]);
  await c.query('COMMIT');transactionOpen=false;try{revalidatePath('/app','layout')}catch{console.error('Enquiry saved; dashboard refresh failed',{reference})};return {ok:true as const,duplicate:false};
 }catch(e){
  if(c&&transactionOpen)try{await c.query('ROLLBACK')}catch{console.error('Enquiry rollback failed',{reference})}
  if(e instanceof PublicFormError){console.error('Enquiry rejected',{reference,stage,code:e.code});return {ok:false as const,code:e.code,error:e.message}}
  const code=typeof (e as {code?:unknown})?.code==='string'?(e as {code:string}).code:'UNEXPECTED';console.error('Enquiry failed',{reference,stage,code});
  return {ok:false as const,code:'SUBMISSION_FAILED',error:code==='23505'?'This request conflicts with another booking. Please try again.':'Could not send your enquiry. Please try again shortly.',reference};
 }finally{c?.release()}
}
