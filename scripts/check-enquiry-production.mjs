import fs from 'node:fs';
const origin=process.argv[2]||'http://127.0.0.1:3001';
if(!['localhost','127.0.0.1'].includes(new URL(origin).hostname))throw Error('This check only targets the local production preview');
const manifest=JSON.parse(fs.readFileSync('.next/server/server-reference-manifest.json','utf8'));
const entry=Object.entries(manifest.node).find(([,v])=>v.exportedName==='submitBuyerEnquiry');if(!entry)throw Error('Enquiry server action not found');
// Deliberately invalid input guarantees that no enquiry, lead or rate-limit record is written.
const response=await fetch(origin+'/my-agency',{method:'POST',headers:{'Next-Action':entry[0],Accept:'text/x-component','Content-Type':'text/plain;charset=UTF-8',Origin:origin},body:JSON.stringify([{slug:'my-agency',name:'Submission diagnostic',phone:'123',notes:'',mode:'enquiry',submissionId:crypto.randomUUID(),consent:true}])});
const body=await response.text(),safe=response.ok&&body.includes('"code":"VALIDATION"')&&!body.includes('Server Components render')&&!body.includes('"digest"');
console.log(JSON.stringify({status:response.status,productionValidationReturnedSafely:safe}));if(!safe)process.exitCode=1;
