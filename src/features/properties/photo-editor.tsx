'use client';
import {useState} from 'react';
import {prepareImageUpload,verifyImageUpload} from '@/app/actions/uploads';
import {createSupabaseBrowser} from '@/lib/supabase/browser';
import {imageSchema} from '@/lib/validation';
import {propertyImages} from '@/lib/property-images';
import type {Property} from '@/lib/types';
import {Button} from '@/components/ui';

export function PhotoEditor({property,onChange,onBusy,onError}:{property:Property;onChange:(photos:string[])=>void;onBusy:(busy:boolean)=>void;onError:(message:string)=>void}){
 const photos=propertyImages(property),[url,setUrl]=useState(''),[uploading,setUploading]=useState(false);
 const addUrl=()=>{const parsed=imageSchema.safeParse(url.trim());if(!parsed.success||!parsed.data){onError('Enter a valid HTTPS image URL');return}if(photos.includes(parsed.data)){onError('This photo is already added');return}if(photos.length>=5){onError('You can add up to 5 photos');return}onChange([...photos,parsed.data]);setUrl('');onError('')};
 return <div className="wide photo-editor"><p className="hint">Add up to 5 photos. JPG, PNG or WebP, up to 5 MB each. The first photo is your cover.</p><label className="field"><span>Upload property photos ({photos.length}/5)</span><input type="file" multiple accept="image/jpeg,image/png,image/webp" disabled={uploading||photos.length>=5} onChange={async e=>{const files=Array.from(e.target.files||[]);e.target.value='';if(!files.length)return;if(files.length+photos.length>5){onError(`Choose up to ${5-photos.length} more photos`);return}if(files.some(f=>!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size<=0||f.size>5*1024*1024)){onError('Each photo must be JPG, PNG or WebP and no larger than 5 MB');return}setUploading(true);onBusy(true);onError('');const uploaded=[...photos];try{for(const file of files){const signed=await prepareImageUpload({type:file.type as 'image/jpeg'|'image/png'|'image/webp',size:file.size});const {error}=await createSupabaseBrowser().storage.from('property-images').uploadToSignedUrl(signed.path,signed.token,file,{contentType:file.type});if(error)throw error;uploaded.push(await verifyImageUpload({path:signed.path,type:file.type}));onChange([...uploaded])}}catch(e){onError(e instanceof Error?e.message:'Photo upload failed. Successfully uploaded photos have been kept.')}finally{setUploading(false);onBusy(false)}}}/></label>{uploading&&<p role="status">Uploading and verifying photos…</p>}
 <div className="photo-editor-grid">{photos.map((src,i)=><div key={src}><img src={src} alt={`Property photo ${i+1}`}/><span>{i===0?'Cover photo':`Photo ${i+1}`}</span><div className="row gap wrap">{i>0&&<button type="button" disabled={uploading} onClick={()=>onChange([src,...photos.filter(p=>p!==src)])}>Make cover</button>}<button type="button" disabled={uploading} onClick={()=>onChange(photos.filter(p=>p!==src))}>Remove</button></div></div>)}</div>
 {photos.length<5&&<div className="photo-url-row"><label className="field"><span>Or add an image URL</span><input type="url" value={url} disabled={uploading} placeholder="https://…" onChange={e=>setUrl(e.target.value)}/></label><Button variant="secondary" disabled={uploading} onClick={addUrl}>Add photo</Button></div>}
 </div>;
}
