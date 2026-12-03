import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {createServer} from 'node:http';
import {build} from 'esbuild';
const gallery=path.resolve('src/components/property-gallery.tsx').replaceAll('\\','/');
const fixture=`import React from 'react';import{createRoot}from'react-dom/client';import{PropertyGallery}from ${JSON.stringify(gallery)};const photos=['#5577aa','#887755','#558866','#885577','#777788'].map((color,i)=>'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><rect width="1200" height="800" fill="'+color+'"/><text x="600" y="440" text-anchor="middle" font-size="160" fill="white">'+(i+1)+'</text></svg>'));createRoot(document.getElementById('root')).render(<PropertyGallery property={{id:'swipe-test',title:'Swipe test',image:photos[0],images:photos}}/>);`;
const bundled=await build({stdin:{contents:fixture,resolveDir:process.cwd(),loader:'tsx'},bundle:true,write:false,jsx:'automatic',platform:'browser',format:'iife',minify:true,define:{'process.env.NODE_ENV':'"production"'}});
const executable=process.env.BROWSER_PATH||['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>fs.existsSync(p));if(!executable)throw Error('Browser unavailable');
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'spac-gallery-swipe-')),port=11500+Math.floor(Math.random()*1000);
const browser=spawn(executable,['--headless=new','--disable-gpu','--no-first-run','--disable-background-networking','--remote-debugging-port='+port,'--user-data-dir='+profile,'about:blank'],{windowsHide:true,stdio:'ignore'});
let ws,fixtureServer;const errors=[],checks=[];
try{
 let pages;for(let i=0;i<60;i++){try{pages=await(await fetch(`http://127.0.0.1:${port}/json/list`)).json();break}catch{await new Promise(r=>setTimeout(r,200))}}
 if(!pages)throw Error('Could not start browser');ws=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject});
 let seq=0;const jobs=new Map();ws.onmessage=e=>{const d=JSON.parse(String(e.data));if(d.id){const j=jobs.get(d.id);if(j){jobs.delete(d.id);d.error?j.reject(Error(d.error.message)):j.resolve(d.result)}}else if(d.method==='Runtime.exceptionThrown')errors.push(d.params.exceptionDetails.exception?.description||d.params.exceptionDetails.text)};
 const call=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;const timeout=setTimeout(()=>{jobs.delete(id);reject(Error('Browser timed out: '+method))},15000);jobs.set(id,{resolve:r=>{clearTimeout(timeout);resolve(r)},reject:e=>{clearTimeout(timeout);reject(e)}});ws.send(JSON.stringify({id,method,params}))});
 const evaluate=async expression=>{let r;try{r=await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true})}catch(e){throw Error(e.message+' '+expression.slice(0,100))}if(r.exceptionDetails)throw Error(r.exceptionDetails.text);return r.result.value};
 const frame=()=>evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
 const count=()=>evaluate("Number(document.querySelector('.gallery-counter').textContent.split('/')[0])");
 const assert=(ok,name)=>{if(!ok)throw Error(name);checks.push(name)};
 await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await call('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:2});
 const css=fs.readFileSync('src/app/globals.css','utf8'),html=`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}body{padding:16px;min-height:2200px}</style></head><body><div id="root"></div><script src="/fixture.js"></script></body></html>`;
 fixtureServer=createServer((req,res)=>{res.setHeader('Content-Type',req.url==='/fixture.js'?'application/javascript':'text/html');res.end(req.url==='/fixture.js'?bundled.outputFiles[0].text:html)});await new Promise(r=>fixtureServer.listen(0,'127.0.0.1',r));
 console.log('Loading gallery fixture');await call('Page.navigate',{url:'http://127.0.0.1:'+fixtureServer.address().port});
 console.log('Waiting for gallery');await evaluate("new Promise((resolve,reject)=>{let n=0;const t=setInterval(()=>{if(document.querySelector('.gallery-open')){clearInterval(t);resolve(true)}else if(n++>100){clearInterval(t);reject(Error('Gallery did not mount'))}},50)})");
 console.log('Gallery mounted');await evaluate("document.querySelector('.gallery-play').click()");await frame();
 const touch=async(selector,dx,dy=0)=>{const rect=await evaluate(`(()=>{const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()`);const startX=rect.x-dx/2,startY=rect.y-dy/2;await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:startX,y:startY,id:1}]});for(let i=1;(dx||dy)&&i<=6;i++){await call('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:startX+dx*i/6,y:startY+dy*i/6,id:1}]});await new Promise(r=>setTimeout(r,15))}await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await frame()};
 await touch('.gallery-open',-150);assert(await count()===2,'Main gallery swipe left');assert(!await evaluate("!!document.querySelector('.photo-viewer')"),'Swipe does not open viewer');
 await touch('.gallery-open',150);assert(await count()===1,'Main gallery swipe right');await touch('.gallery-open',150);assert(await count()===5,'Main gallery wraps to last photo');
 await touch('.gallery-open',0,-140);assert(await count()===5,'Vertical gesture does not change photo');assert(await evaluate('scrollY>20'),'Vertical page scrolling remains available');await new Promise(r=>setTimeout(r,500));await evaluate('window.scrollTo(0,0)');await new Promise(r=>setTimeout(r,100));await frame();
 await touch('.gallery-open',0);assert(await evaluate("!!document.querySelector('.photo-viewer')"),'Tap opens photo viewer');
 await touch('.photo-canvas',-150);assert(await count()===1,'Photo viewer swipe left and wrap');await touch('.photo-canvas',150);assert(await count()===5,'Photo viewer swipe right');
 assert(!await evaluate("!!document.querySelector('.photo-toolbar,[aria-label=\"Zoom in\"],[aria-label=\"Zoom out\"]')"),'No zoom controls');assert(await evaluate("getComputedStyle(document.querySelector('.photo-canvas img')).transform==='none'"),'No image zoom transform');
 await evaluate("document.querySelector('.photo-viewer .next').click()");await frame();assert(await count()===1,'Arrow controls still work');await call('Input.dispatchKeyEvent',{type:'keyDown',key:'ArrowRight',code:'ArrowRight'});await call('Input.dispatchKeyEvent',{type:'keyUp',key:'ArrowRight',code:'ArrowRight'});await frame();assert(await count()===2,'Keyboard navigation still works');
 assert(!errors.length,'No browser runtime errors');console.log(JSON.stringify({checks:checks.length,passed:checks,browserErrors:errors}));
 await Promise.race([call('Browser.close').catch(()=>{}),new Promise(r=>setTimeout(r,1000))]);
}catch(e){console.error(e.message,JSON.stringify(errors));process.exitCode=1}finally{fixtureServer?.close();ws?.close();if(browser.exitCode===null)browser.kill();const resolved=path.resolve(profile);if(resolved.startsWith(path.resolve(os.tmpdir())+path.sep)&&path.basename(resolved).startsWith('spac-gallery-swipe-'))try{fs.rmSync(resolved,{recursive:true,force:true,maxRetries:3,retryDelay:150})}catch{}}
