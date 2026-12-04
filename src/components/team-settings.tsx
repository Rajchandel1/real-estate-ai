'use client';
import {useEffect,useState,type FormEvent} from 'react';
import {listTeam,setTeamMember} from '@/app/actions/team';
import {Button} from './ui';
export function TeamSettings(){
 const [members,setMembers]=useState<Awaited<ReturnType<typeof listTeam>>>([]),[email,setEmail]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[owner,setOwner]=useState(false),[loading,setLoading]=useState(true),[notice,setNotice]=useState('');
 async function load(){setLoading(true);setError('');try{setMembers(await listTeam());setOwner(true)}catch{setError('Could not load team access. Please try again.')}finally{setLoading(false)}}
 useEffect(()=>{void load()},[]);
 async function change(email:string,active:boolean){if(busy)return;setBusy(true);setError('');setNotice('');try{await setTeamMember({email:email.trim(),active});setMembers(await listTeam());setEmail('');setNotice(active?'Agent access granted.':'Agent access revoked.')}catch(e){setError(e instanceof Error&&!('digest' in e)?e.message:'Could not update team access. Please try again.')}finally{setBusy(false)}}
 if(loading)return <p role="status">Loading team access...</p>;
 if(!owner)return <div><p role="alert">{error}</p><Button variant="secondary" onClick={()=>void load()}>Retry team access</Button></div>;
 return <section className="card panel"><h3>Agency team</h3><p>Ask your agent to sign in with Google once, then grant access using their email.</p><form onSubmit={(e:FormEvent)=>{e.preventDefault();void change(email,true)}} className="team-access-form" aria-busy={busy}><input aria-label="Agent email" disabled={busy} type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="agent@example.com"/><Button type="submit" disabled={busy}>{busy?'Updating access...':'Grant agent access'}</Button></form>{error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}<ul className="team-members">{members.map(m=><li key={m.userId}><span>{m.email} · {m.role} · {m.active?'Active':'Revoked'}</span> {m.role!=='owner'&&<Button disabled={busy} variant="secondary" onClick={()=>void change(m.email,!m.active)}>{m.active?'Revoke':'Restore'}</Button>}</li>)}</ul></section>;
}
