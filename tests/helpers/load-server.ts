import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
export function loadServer(file:string,mocks:Record<string,unknown>,env:Record<string,string|undefined>={},globals:Record<string,unknown>={}){
 const require=createRequire(import.meta.url),module={exports:{}};
 const code=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText;
 runInNewContext(code,{module,exports:module.exports,console,process:{env},URL,URLSearchParams,crypto:globalThis.crypto,Buffer,Request,Response,Headers,AbortSignal,fetch,...globals,require:(name:string)=>name==='server-only'?{}:name in mocks?mocks[name]:require(name)});
 return module.exports as Record<string,any>;
}
