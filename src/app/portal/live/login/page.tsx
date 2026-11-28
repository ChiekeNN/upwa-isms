"use client";
import Link from 'next/link';
import { Eye, EyeOff } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { isSupabaseConfigured } from '@/lib/supabase/env';
export default function LiveLoginPage(){
 const router=useRouter();const [error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [showPassword,setShowPassword]=useState(false);
 async function signIn(event:FormEvent<HTMLFormElement>){
  event.preventDefault();setError('');setBusy(true);
  try{
   if(!isSupabaseConfigured())throw new Error('The school database is not configured. Contact the school administrator.');
   const form=new FormData(event.currentTarget);
   const {error}=await createClient().auth.signInWithPassword({email:String(form.get('email')).trim(),password:String(form.get('password'))});
   if(error){
    if(error.code==='invalid_credentials')throw new Error('The email or password was not accepted. If you have not set a personal password, use “Set or reset your password” below.');
    if(error.code==='email_not_confirmed')throw new Error('Confirm your email using the school account confirmation email before signing in.');
    if(error.status===429)throw new Error('Too many sign-in attempts. Please wait a few minutes before trying again.');
    if(error.name==='AuthRetryableFetchError'||(error.status!==undefined&&error.status>=500))throw new Error('The sign-in service is temporarily unavailable. Please try again shortly.');
    throw new Error('Unable to sign in. Try resetting your password or contact the school administrator.');
   }
   router.replace('/portal/live');router.refresh();
  }catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }
 return <main className="min-h-screen bg-upwa-canvas px-4 py-12"><section className="mx-auto max-w-md space-y-5 rounded-3xl border bg-white p-6 shadow-sm">
 <Link href="/portal" className="text-sm font-semibold text-upwa-blue-700">← Back to demonstration</Link>
 <h1 className="text-2xl font-bold text-upwa-navy">School records sign-in</h1>
 <p className="text-sm text-slate-600">Bank statement uploads contain private financial data. Sign in with your authorised school account. Demo access does not grant permission to upload.</p>
 <form onSubmit={signIn} className="space-y-4"><label className="block text-sm font-semibold">Email<input name="email" type="email" autoComplete="username" required className="mt-1 w-full rounded-lg border p-3"/></label><div><label htmlFor="school-password" className="block text-sm font-semibold">Password</label><div className="relative mt-1"><input id="school-password" name="password" type={showPassword?'text':'password'} autoComplete="current-password" required className="w-full rounded-lg border py-3 pl-3 pr-14"/><button type="button" aria-label={showPassword?'Hide password':'Show password'} aria-controls="school-password" aria-pressed={showPassword} onClick={()=>setShowPassword(value=>!value)} className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-lg text-slate-600 hover:text-upwa-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">{showPassword?<EyeOff size={20} aria-hidden="true"/>:<Eye size={20} aria-hidden="true"/>}</button></div></div>
 {error&&<p role="alert" className="text-sm text-rose-700">{error}</p>}
 <button disabled={busy} className="w-full rounded-xl bg-upwa-navy p-3 font-semibold text-white disabled:opacity-50">{busy?'Signing in…':'Sign in to school records'}</button>
 <Link href="/reset-password" className="inline-block text-sm font-semibold text-upwa-blue-700 underline">Set or reset your password</Link>
 <p className="text-xs text-slate-500">Use your personal school-account password. Demo access and newly assigned permissions do not create a password for you.</p>
 </form>
 <p className="text-xs text-slate-500">After signing in, open Finance or Command Console, select a school division, and find Bank reconciliation. The reconciliation database migration must be installed before real imports are available.</p>
 </section></main>;
}
