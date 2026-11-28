"use client";
import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { isSupabaseConfigured } from '@/lib/supabase/env';
export default function LiveLoginPage(){
 const router=useRouter();const [error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function signIn(event:FormEvent<HTMLFormElement>){
  event.preventDefault();setError('');setBusy(true);
  try{
   if(!isSupabaseConfigured())throw new Error('The school database is not configured. Contact the school administrator.');
   const form=new FormData(event.currentTarget);
   const {error}=await createClient().auth.signInWithPassword({email:String(form.get('email')).trim(),password:String(form.get('password'))});
   if(error)throw new Error('Sign-in failed. Check your credentials or contact the school administrator.');
   router.replace('/portal/live');router.refresh();
  }catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }
 return <main className="min-h-screen bg-upwa-canvas px-4 py-12"><section className="mx-auto max-w-md space-y-5 rounded-3xl border bg-white p-6 shadow-sm">
 <Link href="/portal" className="text-sm font-semibold text-upwa-blue-700">← Back to demonstration</Link>
 <h1 className="text-2xl font-bold text-upwa-navy">School records sign-in</h1>
 <p className="text-sm text-slate-600">Bank statement uploads contain private financial data. Sign in with your authorised school account. Demo access does not grant permission to upload.</p>
 <form onSubmit={signIn} className="space-y-4"><label className="block text-sm font-semibold">Email<input name="email" type="email" autoComplete="username" required className="mt-1 w-full rounded-lg border p-3"/></label><label className="block text-sm font-semibold">Password<input name="password" type="password" autoComplete="current-password" required className="mt-1 w-full rounded-lg border p-3"/></label>
 {error&&<p role="alert" className="text-sm text-rose-700">{error}</p>}
 <button disabled={busy} className="w-full rounded-xl bg-upwa-navy p-3 font-semibold text-white disabled:opacity-50">{busy?'Signing in…':'Sign in to school records'}</button></form>
 <p className="text-xs text-slate-500">After signing in, open Finance or Command Console, select a school division, and find Bank reconciliation. The reconciliation database migration must be installed before real imports are available.</p>
 </section></main>;
}
