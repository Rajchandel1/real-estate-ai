import {createRequire} from 'node:module';
import pg from 'pg';
import {loadServer} from '../tests/helpers/load-server.ts';
import {platformAdminEmails} from '../src/lib/platform-access';
import {PUBLIC_AGENCY_AVAILABLE} from '../src/lib/platform-visibility';
import {databasePoolOptions} from '../src/lib/db-options.mjs';
const require=createRequire(import.meta.url);require('@next/env').loadEnvConfig(process.cwd());
const pool=new pg.Pool({...databasePoolOptions(),max:1,connectionTimeoutMillis:20000});
try{
 const emails=platformAdminEmails();console.log(JSON.stringify({onlyRajHasPlatformAdmin:emails.length===1&&emails[0]==='rajchandel1156@gmail.com'}));const user=await pool.query('select id,email from auth.users where lower(email)=any($1::text[]) and email_confirmed_at is not null',[emails]);
 console.log('Confirmed platform admin identity query completed.');
 if(!user.rowCount)throw Error('Configured platform admin has not completed sign-in');
 const api=loadServer('src/lib/platform-admin.ts',{'./db':{pool},'./authz':{requirePlatformAdmin:async()=>user.rows[0]},'./platform-visibility':{PUBLIC_AGENCY_AVAILABLE}});
 const result=await api.readPlatformDashboard('',1);console.log(JSON.stringify({configuredAdminRegistered:true,...result.totals,agencyRows:result.agencies.length,listingRows:result.listings.length}));
}catch(e){console.error('Admin verification failed:',(e as {code?:string}).code||(e instanceof Error?e.message:'Unknown error'));process.exitCode=1}finally{await pool.end()}
