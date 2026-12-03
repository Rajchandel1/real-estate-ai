import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {renderUI} from '../tests/helpers/render-ui.ts';
import {seedWorkspace} from '../src/lib/seed.ts';

// Render the real admin component with sample records. No authentication bypass or live changes.
const data={totals:{users:2,agencies:1,listings:1,disabled_users:0,visitors_today:12},users:[{id:'sample-user',email:'broker@example.com',created_at:'2026-12-01',last_sign_in_at:'2026-12-01',disabled:false,memberships:[{id:'sample-agency',name:'Sample Agency',slug:'sample-agency',role:'owner',active:true}],total:1}],agencies:[{id:'sample-agency',name:'Sample Agency',slug:'sample-agency',owner_email:'broker@example.com',owner_disabled:false,is_suspended:false,listings:1,leads:4,visitors_today:12,visitors_30d:42,views_30d:130,total:1}],listings:[{id:'sample-home',agency_id:'sample-agency',title:'A spacious family home in a beautiful neighbourhood',status:'Active',location:'Baner',city:'Pune',image:'',slug:'sample-agency',agency_name:'Sample Agency',disabled:false,agency_closed:false,total:1}]};
const executable=process.env.BROWSER_PATH||['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>fs.existsSync(p));
if(!executable)throw Error('Browser unavailable');
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'crm-admin-check-')),port=10300+Math.floor(Math.random()*1000),css=fs.readFileSync('src/app/globals.css','utf8');
const browser=spawn(executable,['--headless=new','--disable-gpu','--no-first-run','--disable-background-networking','--remote-debugging-port='+port,'--user-data-dir='+profile,'about:blank'],{windowsHide:true,stdio:'ignore'});
let ws:WebSocket|undefined;
try{
 let pages:any;for(let i=0;i<60;i++){try{pages=await(await fetch(`http://127.0.0.1:${port}/json/list`)).json();break}catch{await new Promise(r=>setTimeout(r,200))}}
 if(!pages)throw Error('Could not start test browser');ws=new WebSocket(pages.find((p:any)=>p.type==='page').webSocketDebuggerUrl);await new Promise<void>((resolve,reject)=>{ws!.onopen=()=>resolve();ws!.onerror=reject});
 let sequence=0;const jobs=new Map<number,{resolve:(value:any)=>void;reject:(e:Error)=>void}>();ws.onmessage=e=>{const d=JSON.parse(String(e.data));const job=jobs.get(d.id);if(job){jobs.delete(d.id);d.error?job.reject(Error(d.error.message)):job.resolve(d.result)}};
 const call=(method:string,params:Record<string,unknown>={})=>new Promise<any>((resolve,reject)=>{const id=++sequence;jobs.set(id,{resolve,reject});ws!.send(JSON.stringify({id,method,params}))});
 const evaluate=async(expression:string)=>{const r=await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.text);return r.result.value};
 await call('Page.enable');const results=[];const workspace=seedWorkspace();workspace.leads.push({...workspace.leads[0],id:'requirement-fixture',name:'Requirement Customer',kind:'requirement',budget:'100 - 1000',type:'apartment',notes:'CUSTOMER REQUIREMENT\nLocation: Baner'});
 const views=[...['leads','visits'].map(section=>({name:'crm-'+section,file:'src/components/crm.tsx',exportName:'CRM',props:{section}})),{name:'crm-requirements',file:'src/components/crm.tsx',exportName:'CRM',props:{section:'leads',initialLeadView:'requirements'}},...['agencies','users','listings','traffic'].map(tab=>({name:'admin-'+tab,file:'src/components/platform-admin-dashboard.tsx',exportName:'PlatformAdminDashboard',props:{data,tab,query:'',page:1,adminEmails:['admin@example.com']}}))];
 let screenshot='';
 for(const view of views){
  const markup=renderUI(view.file,view.exportName,view.props,workspace);
  await call('Page.navigate',{url:'data:text/html;charset=utf-8,'+encodeURIComponent(`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body>${markup}</body></html>`)});
  for(const width of [320,375,390,768,1024,1440]){
   await call('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:width<768});
   await evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
   const state=await evaluate(`(()=>{const mobile=innerWidth<=900;const tables=[...document.querySelectorAll('.responsive-table')];return {pageOverflow:document.documentElement.scrollWidth>document.documentElement.clientWidth+1,tableOverflow:mobile&&tables.some(t=>t.parentElement.scrollWidth>t.parentElement.clientWidth+1),wrongLayout:tables.some(t=>getComputedStyle(t.querySelector('tbody tr')).display!==(mobile?'grid':'table-row')),smallControls:mobile&&[...document.querySelectorAll('.responsive-table .table-actions button,.responsive-table td select,.responsive-table td.table-primary a[href^=\"tel:\"]')].some(e=>e.getBoundingClientRect().height<43)}})()`);results.push({view:view.name,width,...state});
   if(view.name==='crm-leads'&&width===390){await evaluate("document.querySelector('.responsive-table tbody tr').scrollIntoView({block:'start'});window.scrollBy(0,-80)");const shot=await call('Page.captureScreenshot',{format:'png'});screenshot=path.join(os.tmpdir(),'spac-mobile-leads-'+Date.now()+'.png');fs.writeFileSync(screenshot,Buffer.from(shot.data,'base64'));}
  }
 }
 const failures=results.filter(r=>r.pageOverflow||r.tableOverflow||r.wrongLayout||r.smallControls);console.log(JSON.stringify({responsiveTableChecks:results.length,failures,screenshot}));if(failures.length)process.exitCode=1;
 await Promise.race([call('Browser.close').catch(()=>{}),new Promise(r=>setTimeout(r,1000))]);
}catch(e){console.error(e instanceof Error?e.message:'Browser check failed');process.exitCode=1}finally{
 ws?.close();if(browser.exitCode===null)browser.kill();
 const resolved=path.resolve(profile);if(resolved.startsWith(path.resolve(os.tmpdir())+path.sep)&&path.basename(resolved).startsWith('crm-admin-check-'))try{fs.rmSync(resolved,{recursive:true,force:true,maxRetries:3,retryDelay:150})}catch{}
}
