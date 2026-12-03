import {createRequire} from 'node:module';
import pg from 'pg';
import {databasePoolOptions} from '../src/lib/db-options.mjs';
const require=createRequire(import.meta.url);require('@next/env').loadEnvConfig(process.cwd());
const pool=new pg.Pool({...databasePoolOptions(),max:1});
try{const r=await pool.query("select budget,notes from public.leads where notes like '%CUSTOMER REQUIREMENT%' order by created_at desc limit 30");console.log(JSON.stringify(r.rows.map(row=>({currentBudget:row.budget,submittedBudgets:row.notes.split('\n').filter(line=>line.startsWith('Budget: ')).map(line=>line.slice(8))}))))}catch(e){console.error('Budget check failed:',e.code||'connection error');process.exitCode=1}finally{await pool.end()}
