import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import pg from 'pg';
import {databasePoolOptions} from '../src/lib/db-options.mjs';
const require=createRequire(import.meta.url);require('@next/env').loadEnvConfig(process.cwd());
const project='huusdwrwsmlrqrwsgvfv',url=new URL(process.env.DATABASE_URL||'');
if(decodeURIComponent(url.username)!==`postgres.${project}`&&url.hostname!==`db.${project}.supabase.co`)throw Error('Database project mismatch');
const pool=new pg.Pool({...databasePoolOptions(),max:1}),c=await pool.connect();
try{await c.query('BEGIN');await c.query("set local lock_timeout='5s'");await c.query(await readFile(new URL('../supabase/migrations/20261203120000_requirements_inbox.sql',import.meta.url),'utf8'));await c.query('COMMIT');console.log('Requirement inbox migration applied; original submitted budgets restored as separate records.')}catch(e){await c.query('ROLLBACK');console.error('Requirement migration failed:',e.code||'connection error');process.exitCode=1}finally{c.release();await pool.end()}
