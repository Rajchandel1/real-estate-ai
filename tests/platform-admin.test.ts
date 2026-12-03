import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {NextRequest} from 'next/server';
import {loadServer} from './helpers/load-server';
import {isPlatformAdminEmail,platformAdminEmails} from '../src/lib/platform-access';
import {PUBLIC_AGENCY_AVAILABLE,PUBLIC_LISTING_AVAILABLE} from '../src/lib/platform-visibility';
import {emptyWorkspace} from '../src/lib/empty-workspace';
import {emailSlugBase} from '../src/lib/slug-names';
import {reserveAgencySlug} from '../src/lib/agency-slugs';
import {slugSchema} from '../src/lib/validation';
import {renderUI} from './helpers/render-ui';
import {seedWorkspace} from '../src/lib/seed';

test('platform access is an explicit server allowlist, not an agency owner role',async()=>{
 const env={CRM_OWNER_EMAIL:'admin@example.com'};
 assert.equal(isPlatformAdminEmail('ADMIN@example.com',env),true);assert.equal(isPlatformAdminEmail('broker@example.com',env),false);assert.equal(isPlatformAdminEmail('admin@example.com',{}),false);
 assert.deepEqual(platformAdminEmails({...env,PLATFORM_ADMIN_EMAILS:'second@example.com'}),['second@example.com']);
 const auth=(email:string,disabled=false)=>loadServer('src/lib/authz.ts',{
  '@/lib/supabase/server':{createSupabaseServer:async()=>({auth:{getUser:async()=>({data:{user:{id:'u1',email,email_confirmed_at:'2026-01-01'}}})}})},
  '@/lib/db':{pool:{query:async()=>({rows:disabled?[{user_id:'u1'}]:[],rowCount:disabled?1:0}),connect(){throw Error('Must not bootstrap a disabled user')}}},
  './slug-names':{emailSlugBase},'./agency-slugs':{reserveAgencySlug},'./empty-workspace':{emptyWorkspace},'./validation':{slugSchema},'./platform-access':{isPlatformAdminEmail:(email:string)=>isPlatformAdminEmail(email,env)},
 });
 await assert.rejects(()=>auth('broker@example.com').requirePlatformAdmin(),/FORBIDDEN/);
 assert.equal((await auth('admin@example.com').requirePlatformAdmin()).email,'admin@example.com');
 await assert.rejects(()=>auth('broker@example.com',true).requireAgency(),/DASHBOARD_CLOSED/);
});

test('platform UI exposes separate moderation and traffic views and a clear closed-account screen',()=>{
 const data={totals:{users:1,agencies:1,listings:0,disabled_users:0,visitors_today:3},users:[{id:'admin',email:'admin@example.com',created_at:'2026-12-01',last_sign_in_at:null,disabled:false,memberships:[],total:1}],agencies:[],listings:[]};
 const html=renderUI('src/components/platform-admin-dashboard.tsx','PlatformAdminDashboard',{data,tab:'users',query:'',page:1,adminEmails:['admin@example.com']},seedWorkspace());
 for(const label of ['Registered users','Agencies','All listings','Visitor traffic','admin@example.com','Platform admin'])assert.ok(html.includes(label),label);
 assert.match(html,/disabled=""[^>]*>Platform admin/);
 const closed=renderUI('src/components/account-closed.tsx','AccountClosed',{adminEmail:'admin@example.com'},seedWorkspace());assert.ok(closed.includes('Your dashboard is closed by the admin'));assert.ok(closed.includes('mailto:admin@example.com'));
});

test('moderation, public visibility, visitor statistics and admin-only data survive real SQL roundtrips',async()=>{
 const db=new PGlite();try{
 await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key,email text,created_at timestamptz default now(),last_sign_in_at timestamptz);create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);`);
 for(const name of ['20261030045413_neutral_crm.sql','20261201090000_property_gallery.sql','20261201110000_platform_admin.sql','20261201150000_company_slugs.sql','20261203120000_requirements_inbox.sql'])await db.exec(await readFile('supabase/migrations/'+name,'utf8'));
 const admin='00000000-0000-4000-8000-000000000001',owner='00000000-0000-4000-8000-000000000002',agency='00000000-0000-4000-8000-000000000003';
 await db.query("insert into auth.users(id,email) values($1,'admin@example.com'),($2,'broker@example.com')",[admin,owner]);
 await db.query("insert into agencies(id,slug,broker) values($1,'test-agency',$2::jsonb)",[agency,JSON.stringify(emptyWorkspace('test-agency').broker)]);
 await db.query("insert into agency_slug_claims(slug,agency_id) values('test-agency',$1)",[agency]);
 await db.query("insert into agency_memberships(user_id,agency_id,role) values($1,$2,'owner')",[owner,agency]);
 await db.query("insert into properties(id,agency_id,title,purpose,type,price,bhk,baths,sqft,location,city,status) values('listing-1',$1,'Test home','sale','apartment',50,2,2,1000,'Baner','Pune','Active')",[agency]);
 const adapter={query:async(sql:string,params?:unknown[])=>{const r=await db.query(sql,params);return {...r,rowCount:r.rows.length||r.affectedRows||0}},release(){}};
 const pool={...adapter,connect:async()=>adapter},who={id:admin,email:'admin@example.com'};
 const actions=loadServer('src/app/actions/platform-admin.ts',{'@/lib/db':{pool},'@/lib/authz':{requirePlatformAdmin:async()=>who},'@/lib/platform-access':{isPlatformAdminEmail:(email:string)=>email==='admin@example.com'},'next/cache':{revalidatePath(){}}});
 const visible=async()=>(await db.query(`select p.id from properties p join agencies a on a.id=p.agency_id where ${PUBLIC_AGENCY_AVAILABLE} and ${PUBLIC_LISTING_AVAILABLE}`)).rows.length;
 assert.equal(await visible(),1);
 const first=await actions.moderatePlatform({kind:'listing',id:'listing-1',agencyId:agency,disabled:true});assert.equal(first.ok,true,JSON.stringify(first));assert.equal(await visible(),0);
 await db.query("update properties set status='Active' where id='listing-1'");assert.equal(await visible(),0,'Broker status changes cannot undo moderation');
 assert.equal((await actions.moderatePlatform({kind:'listing',id:'listing-1',agencyId:agency,disabled:false})).ok,true);assert.equal(await visible(),1);
 await actions.moderatePlatform({kind:'agency',id:agency,disabled:true});assert.equal(await visible(),0);
 await actions.moderatePlatform({kind:'agency',id:agency,disabled:false});assert.equal(await visible(),1);
 await actions.moderatePlatform({kind:'user',id:owner,disabled:true});assert.equal(await visible(),0);
 await actions.moderatePlatform({kind:'user',id:owner,disabled:false});assert.equal(await visible(),1);
 assert.equal((await actions.moderatePlatform({kind:'user',id:admin,disabled:true})).ok,false,'Admin cannot lock themselves out');
 const guard=loadServer('src/lib/authz.ts',{'@/lib/db':{pool},'@/lib/supabase/server':{},'./slug-names':{emailSlugBase},'./agency-slugs':{reserveAgencySlug},'./empty-workspace':{emptyWorkspace},'./validation':{slugSchema},'./platform-access':{isPlatformAdminEmail}});
 await guard.assertAgencyOpen(adapter,agency,owner);await actions.moderatePlatform({kind:'agency',id:agency,disabled:true});await assert.rejects(()=>guard.assertAgencyOpen(adapter,agency,owner),/DASHBOARD_CLOSED/);await actions.moderatePlatform({kind:'agency',id:agency,disabled:false});
 const tracker=loadServer('src/app/api/visitor/route.ts',{'@/lib/db':{pool},'@/lib/validation':{slugSchema},'@/lib/platform-visibility':{PUBLIC_AGENCY_AVAILABLE,PUBLIC_LISTING_AVAILABLE},'@/lib/rate-limit':{consumeLimit:async()=>{}}});
 const visit=()=>new NextRequest('http://localhost/api/visitor',{method:'POST',headers:{origin:'http://localhost','Content-Type':'application/json'},body:JSON.stringify({slug:'test-agency',visitorId:owner})});
 assert.equal((await tracker.POST(visit())).status,204);assert.equal((await tracker.POST(visit())).status,204);
 const traffic=await db.query<{page_views:number;visitor_hash:string}>('select page_views,visitor_hash from agency_visitors_daily');assert.equal(traffic.rows.length,1);assert.equal(traffic.rows[0].page_views,2);assert.notEqual(traffic.rows[0].visitor_hash,owner);
 const dashboard=loadServer('src/lib/platform-admin.ts',{'./db':{pool},'./authz':{requirePlatformAdmin:async()=>who},'./platform-visibility':{PUBLIC_AGENCY_AVAILABLE}});const data=await dashboard.readPlatformDashboard('',1);assert.equal(data.totals.users,2);assert.equal(data.agencies[0].visitors_today,1);assert.equal(data.agencies[0].visitors_30d,1);assert.equal(data.agencies[0].views_30d,2);assert.equal(data.listings.length,1);
 for(const table of ['platform_user_controls','platform_listing_controls','agency_visitors_daily','platform_audit_events']){const r=await db.query<{allowed:boolean}>("select has_table_privilege('authenticated',$1,'SELECT,INSERT,UPDATE,DELETE') allowed",['public.'+table]);assert.equal(r.rows[0].allowed,false)}
 const denied=loadServer('src/app/actions/platform-admin.ts',{'@/lib/db':{pool:{connect(){throw Error('No database access expected')}}},'@/lib/authz':{requirePlatformAdmin:async()=>{throw Error('FORBIDDEN')}},'@/lib/platform-access':{isPlatformAdminEmail},'next/cache':{revalidatePath(){}}});await assert.rejects(()=>denied.moderatePlatform({kind:'agency',id:agency,disabled:true}),/FORBIDDEN/);
 }finally{await db.close()}
});
