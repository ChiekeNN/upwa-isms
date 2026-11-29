"use client";
import { useState } from 'react';
import { Camera } from 'lucide-react';
import { useDemo } from '../store';
import { prepareProfilePhoto, profilePhoto, type PhotoKind } from '../photos';

export function ProfilePhoto({kind,id,name}:{kind:PhotoKind;id:string;name:string}){
 const {data,update}=useDemo();const [busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const person=data?.[kind].find(p=>p.id===id);if(!person)return null;
 return <div className="flex flex-col items-center gap-3">
 {/* Native img supports browser-local uploaded data URLs as well as bundled demo assets. */}
 {/* eslint-disable-next-line @next/next/no-img-element */}
 <img src={profilePhoto(kind,person)} alt={`${name} profile photograph`} className="h-36 w-36 rounded-2xl border border-slate-200 object-cover shadow-sm"/>
 <label className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-upwa-navy focus-within:ring-2 focus-within:ring-upwa-blue-600 ${busy?'pointer-events-none opacity-50':''}`}><Camera size={16} aria-hidden="true"/>{busy?'Preparing photo…':person.photoUrl?'Change photograph':'Upload photograph'}
 <input aria-label={`Upload photograph for ${name}`} type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} className="sr-only" onChange={async e=>{const f=e.target.files?.[0];e.target.value='';if(!f)return;setBusy(true);setError('');setMessage('');try{const photoUrl=await prepareProfilePhoto(f);update(kind,id,{photoUrl});setMessage('Photograph updated for this demonstration.');}catch(e){setError((e as Error).message);}finally{setBusy(false);}}}/></label>
 {person.photoUrl&&<button type="button" className="min-h-9 text-xs font-semibold text-upwa-blue-700 underline" disabled={busy} onClick={()=>{update(kind,id,{photoUrl:undefined});setMessage('Demo photograph restored.');setError('');}}>Restore demo photo</button>}
 <p className="max-w-xs text-center text-[11px] text-slate-500">{person.photoUrl?'Uploaded demo photograph.':'Fictional AI-generated demo photograph; reused across sample records.'} JPEG, PNG or WebP, up to 5 MB. Stored only in this browser. The centre is cropped to a square.</p>
 {message&&<p role="status" className="max-w-xs text-center text-xs text-upwa-green-700">{message}</p>}{error&&<p role="alert" className="max-w-xs text-center text-xs text-rose-700">{error}</p>}
 </div>;
}
