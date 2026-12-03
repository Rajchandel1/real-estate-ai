'use client';
import {useEffect,useState} from 'react';
import {Check,Copy} from 'lucide-react';
export function CopyWebsiteUrl({href}:{href:string}){
 const [copied,setCopied]=useState(false),[manual,setManual]=useState('');
 useEffect(()=>{if(!copied)return;const timer=setTimeout(()=>setCopied(false),3000);return()=>clearTimeout(timer)},[copied]);
 const copy=async()=>{
  const url=new URL(href,window.location.origin).href;setCopied(false);setManual('');
  try{if(navigator.clipboard){await navigator.clipboard.writeText(url);setCopied(true);return}}catch{}
  const previous=document.activeElement as HTMLElement|null,field=document.createElement('textarea');field.value=url;field.readOnly=true;field.style.cssText='position:fixed;left:-9999px;top:0;opacity:0';document.body.appendChild(field);
  try{field.focus({preventScroll:true});field.select();if(document.execCommand('copy')){setCopied(true);return}}catch{}finally{field.remove();previous?.focus({preventScroll:true})}
  setManual(url);
 };
 return <div className="copy-url-wrap"><button type="button" className="btn secondary full" onClick={()=>void copy()} aria-live="polite">{copied?<Check size={15}/>:<Copy size={15}/>} {copied?'Copied!':'Copy URL'}</button>{manual&&<label className="copy-url-manual"><small>Select and copy your website URL</small><input aria-label="Website URL to copy" readOnly value={manual} onFocus={e=>e.currentTarget.select()} onClick={e=>e.currentTarget.select()}/></label>}</div>;
}
