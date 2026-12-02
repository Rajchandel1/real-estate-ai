import {createRequire} from 'node:module';
import pg from 'pg';
import {databasePoolOptions} from '../src/lib/db-options.mjs';
const require=createRequire(import.meta.url);require('@next/env').loadEnvConfig(process.cwd());
const pool=new pg.Pool({...databasePoolOptions(),max:1});
try{
 const columns=await pool.query("select column_name from information_schema.columns where table_schema='public' and table_name='properties' and column_name='images'");
 const policies=await pool.query("select policyname from pg_policies where schemaname='storage' and tablename='objects' and policyname like 'property_images_%'");
 console.log(JSON.stringify({galleryColumnPresent:columns.rowCount===1,storagePolicies:policies.rows.map(p=>p.policyname),serverStorageKeyConfigured:!!process.env.SUPABASE_SECRET_KEY}));
}catch(e){console.error('Gallery verification failed:',e.code||'connection error');process.exitCode=1}finally{await pool.end()}
