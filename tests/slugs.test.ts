import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {companySlugBase,emailSlugBase,slugBase,slugCandidate,SLUG_SUFFIXES} from '../src/lib/slug-names';
import {reserveAgencySlug,chooseAgencySlug} from '../src/lib/agency-slugs';
import {emptyWorkspace} from '../src/lib/empty-workspace';
import {workspaceSchema,visitIsFuture} from '../src/lib/validation';
import {readRecords,syncRecords,fromRow} from '../src/lib/records';
import {PUBLIC_AGENCY_AVAILABLE,PUBLIC_LISTING_AVAILABLE} from '../src/lib/platform-visibility';
import {loadServer} from './helpers/load-server';
import {renderUI} from './helpers/render-ui';
import {seedWorkspace} from '../src/lib/seed';

test('company URL names are readable, bounded and have prepared collision suffixes',()=>{
 assert.equal(slugBase('  Élite Homes & Co. '),'elite-homes-co');assert.equal(emailSlugBase('raj.chandel+work@example.com'),'raj-chandel-work');
 assert.equal(companySlugBase('My Agency'),null);assert.equal(companySlugBase('!!!'),null);assert.equal(slugCandidate('green-homes',1),'green-homes-pro');assert.equal(slugCandidate('green-homes',2),'green-homes-prime');assert.equal(slugCandidate('green-homes',SLUG_SUFFIXES.length+1),'green-homes-pro-2');
 const w=seedWorkspace();w.broker.name='Green Homes';w.broker.showCompanyNameInUrl=true;
 const html=renderUI('src/components/brand-settings.tsx','BrandSettings',{openBackup(){},exportBackup(){}},w);assert.ok(html.includes('Show company name in URL'));assert.ok(html.includes('/green-homes'));
 const login=renderUI('src/components/login-card.tsx','LoginCard',{},w);assert.ok(login.includes('Welcome to Spac'));assert.equal(login.includes('Forma'),false);
});

test('company URL opt-in, collisions, owner-only changes and old links work through real workspace saves',async()=>{
 const db=new PGlite();try{
 await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key,email text);create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);`);
 for(const file of ['20261030045413_neutral_crm.sql','20261201090000_property_gallery.sql','20261201110000_platform_admin.sql'])await db.exec(await readFile('supabase/migrations/'+file,'utf8'));
 const a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002',u='00000000-0000-4000-8000-000000000003',v='00000000-0000-4000-8000-000000000004';
 await db.query("insert into auth.users(id,email) values($1,'alice.one@example.com'),($2,'alice.one@another.com')",[u,v]);
 for(const [id,slug,user] of [[a,'alice-one',u],[b,'alice-one-pro',v]]){await db.query('insert into agencies(id,slug,broker) values($1,$2,$3::jsonb)',[id,slug,JSON.stringify(emptyWorkspace(slug).broker)]);await db.query("insert into agency_memberships(user_id,agency_id,role) values($1,$2,'owner')",[user,id])}
 await db.exec(await readFile('supabase/migrations/20261201150000_company_slugs.sql','utf8'));
 const adapter={query:async(sql:string,args?:unknown[])=>{const r=await db.query(sql,args);return {...r,rowCount:r.rows.length||r.affectedRows||0}},release(){}};
 const pool={...adapter,connect:async()=>adapter};let member={agencyId:a,userId:u,role:'owner',slug:'alice-one',timeZone:'Asia/Kolkata'};
 const server=loadServer('src/lib/workspace-server.ts',{'@/lib/db':{pool},'@/lib/authz':{requireAgency:async()=>member,assertAgencyOpen:async()=>{}},'./validation':{workspaceSchema,visitIsFuture},'./records':{readRecords,syncRecords,fromRow},'./agency-slugs':{chooseAgencySlug},'./platform-visibility':{PUBLIC_AGENCY_AVAILABLE,PUBLIC_LISTING_AVAILABLE}});
 let first={...emptyWorkspace('alice-one'),broker:{...emptyWorkspace('alice-one').broker,name:'Green Homes',logo:'https://example.com/company-logo.png',showCompanyNameInUrl:true}};
 const saved=await server.writePrivateWorkspace(first,0);assert.equal(saved.slug,'green-homes');assert.equal((await server.readPublicWorkspace('alice-one')).broker.slug,'green-homes');
 assert.equal((await server.readPublicWorkspace('alice-one')).broker.logo,'https://example.com/company-logo.png');
 member={...member,agencyId:b,userId:v,slug:'alice-one-pro'};
 const second={...first,broker:{...first.broker,slug:'forged-address'}};const duplicate=await server.writePrivateWorkspace(second,0);assert.equal(duplicate.slug,'green-homes-pro');
 member={...member,agencyId:a,userId:u,slug:'green-homes'};
 const disabled=await server.writePrivateWorkspace({...first,broker:{...first.broker,showCompanyNameInUrl:false}},1);assert.equal(disabled.slug,'alice-one');
 assert.equal((await server.readPublicWorkspace('green-homes')).broker.slug,'alice-one','Old company URL resolves to the same owner');
 const rename=await server.writePrivateWorkspace({...first,broker:{...first.broker,name:'Bright Nest'}},2);assert.equal(rename.slug,'bright-nest');assert.equal((await server.readPublicWorkspace('green-homes')).broker.slug,'bright-nest');
 member={...member,role:'agent'};await assert.rejects(()=>server.writePrivateWorkspace({...first,broker:{...first.broker,name:'Hijacked'}},3),/Only the owner/);
 await db.exec('begin');const reserved=await reserveAgencySlug(adapter as any,b,'admin');assert.equal(reserved,'admin-pro');await db.exec('commit');
 const claim=await db.query<{agency_id:string}>("select agency_id from agency_slug_claims where slug='green-homes'");assert.equal(claim.rows[0].agency_id,a);
 assert.equal((await db.query<{allowed:boolean}>("select has_table_privilege('authenticated','agency_slug_claims','INSERT,UPDATE,DELETE') allowed")).rows[0].allowed,false);
 }finally{await db.close()}
});
