"use client";

import { settlementPaymentReserved, settlementReserved } from '../bank-settlements';
import { useState } from 'react';
import { Upload, Download } from 'lucide-react';
import { parseStatement, type StatementLine } from '@/lib/finance/reconciliation';
import { useDemo } from '../store';
import { linkedPaymentIds, paymentLinked } from '../payment-batches';
import { naira, uid } from '../format';
import { Button } from '../ui';

import type {DemoData,Payment} from '../types';
function rematchable(data:DemoData,p:Payment){return !settlementPaymentReserved(data,p.id)&&!p.batchId&&!paymentLinked(data,p.id)&&!(data.financeCorrections??[]).some(r=>r.status==='PENDING_REVIEW'&&r.paymentIds.includes(p.id))&&!(data.paymentBatches??[]).some(b=>b.status!=='REJECTED'&&b.paymentIds.includes(p.id));}

/** Presentation sandbox only. Never sends files or records to production APIs. */
export function DemoStatementUpload(){
 const {data,replaceAll,update,notify}=useDemo();
 const [rows,setRows]=useState<StatementLine[]>([]),[filename,setFilename]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 if(!data)return null;
 const snapshot=data;
 function downloadSample(){
  const p=snapshot.payments.find(p=>p.status==='CONFIRMED'&&rematchable(snapshot,p)&&p.reference&&!snapshot.bankCredits.some(c=>c.reference.trim().toUpperCase()===p.reference.trim().toUpperCase()));
  const day=new Date().toISOString().slice(0,10);
  const escape=(s:string)=>`"${s.replaceAll('"','""')}"`;
  const ref=`DEMO-${Date.now()}`;
  const csv='date,reference,description,amount\n'+(p?`${p.paidAt},${escape(p.reference)},Sample fee payment,${p.amount}\n`:'')+`${day},${ref},Unallocated sample credit,25000\n${day},${ref}-FEE,Sample bank charge,-50\n`;
  const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));const a=document.createElement('a');a.href=url;a.download='demo-bank-statement.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 function importRows(){
  setError('');
  const credits=rows.filter(r=>r.amount>0);
  const existing=new Set(snapshot.bankCredits.map(c=>c.reference.trim().toUpperCase()));
  if(credits.some(r=>existing.has(r.reference.toUpperCase()))){setError('A credit reference already exists in this demo. Use new unique sample references. Nothing was imported.');return;}
  if(!credits.length){setError('The file contains no positive bank credits to import.');return;}
  replaceAll('bankCredits',[...credits.map(r=>({id:uid('bnk'),date:r.date,amount:r.amount,channel:'BANK_TRANSFER' as const,payerName:r.description,reference:r.reference,bank:'Uploaded demonstration statement',matchedPaymentId:null,matchedReceiptNumber:null,status:'UNMATCHED' as const,studentId:null,note:`Demo CSV: ${filename}. Unverified sample source.`})),...snapshot.bankCredits]);
  notify(`${credits.length} sample credit(s) imported`,'success','Demo money-trail totals updated locally. Debits are previewed only; this is not a balance reconciliation.');setRows([]);setFilename('');
 }
 const available=snapshot.payments.filter(p=>p.status==='CONFIRMED'&&rematchable(snapshot,p));
 const candidates=snapshot.bankCredits.filter(c=>c.status==='UNMATCHED'&&!settlementReserved(snapshot,c.id)&&!c.matchedBatchId&&!linkedPaymentIds(c).length).map(c=>({credit:c,payments:available.filter(p=>c.date>=p.paidAt&&p.reference.trim().toUpperCase()===c.reference.trim().toUpperCase()&&Math.round(p.amount*100)===Math.round(c.amount*100))}));
 return <section className="space-y-4 rounded-2xl border border-upwa-blue-200 bg-white p-5">
 <div><p className="text-xs font-bold uppercase tracking-wider text-upwa-blue-700">Super admin · demonstration tools</p><h3 className="mt-1 text-lg font-bold text-upwa-navy">Upload a bank statement</h3><p className="mt-2 text-sm text-slate-600">No additional sign-in is needed for this demonstration. Use a sample CSV to update the money trail and demonstrate matching. Nothing is sent to the school database or a bank.</p></div>
 <div className="flex flex-wrap items-center gap-3"><Button icon={<Download size={16}/>} onClick={downloadSample}>Download sample CSV</Button><label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-upwa-navy"><Upload size={16} aria-hidden="true"/> Choose sample statement<input type="file" accept=".csv,text/csv" disabled={busy} className="sr-only" onChange={async e=>{const file=e.target.files?.[0];e.target.value='';setError('');setRows([]);setFilename('');if(!file)return;setBusy(true);try{if(file.size>2097152)throw new Error('Choose a CSV up to 2 MB.');const parsed=parseStatement(await file.text());setRows(parsed);setFilename(file.name);}catch(e){setError((e as Error).message);}finally{setBusy(false);}}}/></label></div>
 <p className="text-xs text-slate-500">CSV columns: date,reference,description,amount. Dates: YYYY-MM-DD. Credits positive, debits negative. CSV only—not PDF/image analysis. Sample data is stored in this browser; use Settings → Reset demonstration to restore it. Do not upload confidential documents here.</p>
 {busy&&<p role="status" className="text-sm">Reading sample CSV…</p>}{error&&<p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
 {rows.length>0&&<div className="space-y-3"><p className="text-sm font-semibold">Preview: {filename} · {rows.length} transactions · {rows.filter(r=>r.amount>0).length} credits</p><div className="max-h-64 overflow-auto"><table className="w-full text-left text-xs"><thead><tr>{['Date','Reference','Description','Amount'].map(t=><th className="p-2" key={t}>{t}</th>)}</tr></thead><tbody>{rows.map((r,i)=><tr key={i} className="border-t"><td className="p-2">{r.date}</td><td className="p-2">{r.reference}</td><td className="p-2">{r.description}</td><td className="p-2">{naira(r.amount)}</td></tr>)}</tbody></table></div><p className="text-xs text-amber-800">Only positive credits enter the demo income trail. Debits do not change expenses or account balances. Imported credits start unmatched.</p><Button onClick={importRows}>Import credits into demonstration</Button><Button variant="ghost" onClick={()=>{setRows([]);setFilename('');}}>Cancel preview</Button></div>}
 {candidates.length>0&&<div className="space-y-2"><h4 className="text-sm font-bold">Review imported sample credits</h4>{candidates.map(({credit,payments})=><div key={credit.id} className="rounded-lg bg-slate-50 p-3 text-sm"><p>{credit.reference} · {naira(credit.amount)}</p>{payments.length===1?<Button size="sm" onClick={()=>{const p=payments[0];if(!rematchable(snapshot,p)){setError('This sample ledger payment is already linked.');return;}update('bankCredits',credit.id,{matchedPaymentId:p.id,matchedPaymentIds:[p.id],matchedReceiptNumber:p.receiptNumber,status:'MATCHED',studentId:p.studentId,note:'Demonstration match approved by super admin: exact reference and amount.'});notify('Sample match approved');}}>Approve sample ledger match</Button>:<p className="mt-1 text-xs text-amber-800">{payments.length?'Multiple candidates: leave unmatched for review.':'No unique exact reference/amount match. Credit remains unallocated.'}</p>}</div>)}</div>}
 </section>;
}
