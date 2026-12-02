'use client';
import {useEffect,useState,type ReactNode} from 'react';
import {AccountClosed} from './account-closed';
export function AccountAccessGuard({children,adminEmail}:{children:ReactNode;adminEmail:string}){
 const [closed,setClosed]=useState(false),[revoked,setRevoked]=useState(false);
 useEffect(()=>{let active=true,pending=false;const controller=new AbortController();const check=async()=>{if(pending||document.visibilityState==='hidden')return;pending=true;try{const r=await fetch('/api/account-status',{cache:'no-store',signal:controller.signal});if(r.status===403){const d=await r.json();if(active){setClosed(true);setRevoked(d.revoked===true)}}else if(r.status===401&&active)location.assign('/login')}catch{}finally{pending=false}};const timer=setInterval(()=>void check(),15000);window.addEventListener('focus',check);document.addEventListener('visibilitychange',check);return()=>{active=false;controller.abort();clearInterval(timer);window.removeEventListener('focus',check);document.removeEventListener('visibilitychange',check)}},[]);
 return closed?<AccountClosed adminEmail={adminEmail} revoked={revoked}/>:children;
}
