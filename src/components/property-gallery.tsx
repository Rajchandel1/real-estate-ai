'use client';
import {useEffect,useState,type PointerEvent} from 'react';
import {ChevronLeft,ChevronRight,Expand,Pause,Play,ZoomIn,ZoomOut} from 'lucide-react';
import type {Property} from '@/lib/types';
import {propertyImages} from '@/lib/property-images';
import {Modal} from './ui';

export function PropertyGallery({property}:{property:Property}){
 const photos=propertyImages(property),[index,setIndex]=useState(0),[open,setOpen]=useState(false),[paused,setPaused]=useState(false),[hovered,setHovered]=useState(false),[zoom,setZoom]=useState(1),[offset,setOffset]=useState({x:0,y:0});
 const [drag,setDrag]=useState<{x:number;y:number;ox:number;oy:number}|null>(null);
 const current=Math.min(index,Math.max(0,photos.length-1));
 const move=(delta:number)=>{setIndex(i=>(i+delta+photos.length)%photos.length);setZoom(1);setOffset({x:0,y:0})};
 useEffect(()=>{if(photos.length<2||open||paused||hovered||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;const timer=setInterval(()=>setIndex(i=>(i+1)%photos.length),5000);return()=>clearInterval(timer)},[photos.length,open,paused,hovered]);
 useEffect(()=>{if(!open)return;const key=(e:KeyboardEvent)=>{if(e.key==='ArrowLeft'){e.preventDefault();move(-1)}if(e.key==='ArrowRight'){e.preventDefault();move(1)}};document.addEventListener('keydown',key);return()=>document.removeEventListener('keydown',key)},[open,photos.length]);
 useEffect(()=>{setIndex(0);setZoom(1);setOffset({x:0,y:0});setOpen(false)},[property.id]);
 if(!photos.length)return <div className="gallery-empty">No photos added yet</div>;
 const controls=<><button type="button" className="gallery-arrow previous" aria-label="Previous photo" onClick={()=>move(-1)}><ChevronLeft/></button><button type="button" className="gallery-arrow next" aria-label="Next photo" onClick={()=>move(1)}><ChevronRight/></button></>;
 const pointerDown=(e:PointerEvent<HTMLDivElement>)=>{if(zoom<=1)return;e.currentTarget.setPointerCapture(e.pointerId);setDrag({x:e.clientX,y:e.clientY,ox:offset.x,oy:offset.y})};
 const changeZoom=(delta:number)=>{setZoom(z=>Math.min(4,Math.max(1,z+delta)));setOffset({x:0,y:0})};
 return <section className="property-gallery" aria-label="Property photos" onMouseEnter={()=>setHovered(true)} onMouseLeave={()=>setHovered(false)} onFocusCapture={()=>setHovered(true)} onBlurCapture={e=>{if(!e.currentTarget.contains(e.relatedTarget))setHovered(false)}}>
  <div className="gallery-main"><button type="button" className="gallery-open" onClick={()=>setOpen(true)} aria-label={`Open photo ${current+1} of ${photos.length}`}><img src={photos[current]} alt={`${property.title} — photo ${current+1}`} decoding="async"/><span className="gallery-expand"><Expand size={16}/> View photos</span></button>{photos.length>1&&controls}<span className="gallery-counter">{current+1} / {photos.length}</span>{photos.length>1&&<button type="button" className="gallery-play" onClick={()=>setPaused(v=>!v)} aria-label={paused?'Play slideshow':'Pause slideshow'}>{paused?<Play size={16}/>:<Pause size={16}/>}</button>}</div>
  {photos.length>1&&<div className="gallery-thumbnails">{photos.map((src,i)=><button type="button" key={src} aria-label={`Show photo ${i+1}`} aria-pressed={current===i} onClick={()=>{setIndex(i);setZoom(1);setOffset({x:0,y:0})}}><img src={src} alt="" loading="lazy"/></button>)}</div>}
  {open&&<Modal title={property.title} subtitle={`Photo ${current+1} of ${photos.length} · Zoom and drag to explore`} wide onClose={()=>{setOpen(false);setZoom(1);setOffset({x:0,y:0})}}><div className="photo-viewer"><div className={`photo-canvas ${zoom>1?'zoomed':''}`} onPointerDown={pointerDown} onPointerMove={e=>{if(drag)setOffset({x:drag.ox+e.clientX-drag.x,y:drag.oy+e.clientY-drag.y})}} onPointerUp={()=>setDrag(null)} onPointerCancel={()=>setDrag(null)} onDoubleClick={()=>changeZoom(zoom>1?-3:1)}><img draggable={false} src={photos[current]} alt={`${property.title} — photo ${current+1}`} style={{transform:`translate(${offset.x}px,${offset.y}px) scale(${zoom})`}}/></div>{photos.length>1&&controls}<div className="photo-toolbar"><button type="button" aria-label="Zoom out" disabled={zoom<=1} onClick={()=>changeZoom(-.5)}><ZoomOut size={20}/></button><span>{Math.round(zoom*100)}%</span><button type="button" aria-label="Zoom in" disabled={zoom>=4} onClick={()=>changeZoom(.5)}><ZoomIn size={20}/></button><button type="button" onClick={()=>{setZoom(1);setOffset({x:0,y:0})}}>Reset</button></div></div></Modal>}
 </section>;
}
