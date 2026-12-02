'use client';
import {useEffect,useRef} from 'react';
import {usePathname} from 'next/navigation';
export function VisitorTracker({slug}:{slug:string}){
 const pathname=usePathname(),last=useRef('');
 useEffect(()=>{if(!pathname||pathname!=='/'+slug&&!pathname.startsWith('/'+slug+'/properties/')||last.current===pathname)return;last.current=pathname;if(navigator.doNotTrack==='1')return;let id:string;try{const key='catalogue-visitor:'+slug;id=localStorage.getItem(key)||crypto.randomUUID();localStorage.setItem(key,id)}catch{return}void fetch('/api/visitor',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({slug,visitorId:id,propertyId:pathname.startsWith('/'+slug+'/properties/')?decodeURIComponent(pathname.split('/').pop()!):undefined}),keepalive:true}).catch(()=>{})},[slug,pathname]);
 return null;
}
