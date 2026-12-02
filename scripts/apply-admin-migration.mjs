import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import pg from 'pg';
import {databasePoolOptions} from '../src/lib/db-options.mjs';
const require=createRequire(import.meta.url);require('@next/env').loadEnvConfig(process.cwd());
const target='huusdwrwsmlrqrwsgvfv',url=new URL(process.env.DATABASE_URL||'');
if(decodeURIComponent(url.username)!==`postgres.${target}`&&url.hostname!==`db.${target}.supabase.co`)throw Error('Database does not match the confirmed project');
if(new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname!==`${target}.supabase.co`)throw Error('Supabase project mismatch');
const pool=new pg.Pool({...databasePoolOptions(),max:1}),c=await pool.connect();
try{
 await c.query('BEGIN');await c.query("SET LOCAL lock_timeout='5s'");
 await c.query(await readFile(new URL('../supabase/migrations/20261201110000_platform_admin.sql',import.meta.url),'utf8'));
 await c.query('COMMIT');console.log('Platform admin migration applied. Existing accounts and listings remain active.');
}catch(e){await c.query('ROLLBACK');console.error('Admin migration failed:',e.code||'connection or migration error');process.exitCode=1}finally{c.release();await pool.end()}
