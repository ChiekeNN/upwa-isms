import { createHash } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requirePortalAccess } from '@/lib/auth/portal-access';
import { parseStatement, suggestMatches } from '@/lib/finance/reconciliation';
export const runtime = 'nodejs';
export async function GET(request: NextRequest) {
  const division = request.nextUrl.searchParams.get('division') || 'ALL';
  const result = await requirePortalAccess(division,['finance.read','finance.reconcile','executive.read']);
  if (!result.ok) return result.response;
  const {access:a}=result;
  let q=a.supabase.from('bank_reconciliations').select('*').order('created_at',{ascending:false}).limit(30);
  if(a.divisionId) q=q.eq('division_id',a.divisionId);
  const headers=await q;
  if(headers.error) return NextResponse.json({error:'Reconciliation unavailable. Apply the statement reconciliation migration.'},{status:503});
  const ids=(headers.data??[]).map(r=>r.id);
  const chosen=request.nextUrl.searchParams.get('statement') || ids[0];
  if(chosen && !ids.includes(chosen)) return NextResponse.json({error:'Select an accessible recent statement.'},{status:404});
  const header=headers.data?.find(r=>r.id===chosen);
  if(!header) return NextResponse.json({statements:[],lines:[],payments:[],decisions:[]});
  const [lines,payments,decisions]=await Promise.all([
    a.supabase.from('bank_statement_lines').select('*').eq('reconciliation_id',chosen).order('transaction_date').limit(5001),
    a.supabase.from('payment_transactions').select('id,external_reference,settlement_reference,amount,status,created_at,student_id,verified_by,payment_evidence(id,submitted_by,created_at),payment_allocations(invoice_id,amount)').eq('division_id',header.division_id).gte('created_at',header.period_start+'T00:00:00Z').lte('created_at',header.period_end+'T23:59:59Z').limit(5001),
    a.supabase.from('reconciliation_decisions').select('*').eq('division_id',header.division_id).order('created_at',{ascending:false}).limit(100),
  ]);
  if(lines.error||payments.error||decisions.error) return NextResponse.json({error:'Unable to load reconciliation sources.'},{status:503});
  if((payments.data?.length??0)>5000) return NextResponse.json({error:'Too many payments. Use a shorter statement period; totals will not be silently truncated.'},{status:422});
  const rows=(lines.data??[]).map(l=>({...l,suggestions:suggestMatches({date:l.transaction_date,reference:l.reference??'',description:l.description,amount:Number(l.amount)},payments.data??[])}));
  const linked = new Set(rows.flatMap(l=>l.matched_payment_id?[l.matched_payment_id]:[]));
  const verified = (payments.data??[]).filter(p=>p.status==='VERIFIED');
  const summary = {bankCredits:rows.filter(l=>Number(l.amount)>0).reduce((n,l)=>n+Number(l.amount),0),verifiedLedger:verified.reduce((n,p)=>n+Number(p.amount),0),unmatchedCredits:rows.filter(l=>Number(l.amount)>0&&!l.matched_payment_id).length,verifiedWithoutBankLink:verified.filter(p=>!linked.has(p.id)).length,parentClaimsAwaitingVerification:(payments.data??[]).filter(p=>p.payment_evidence?.length&&p.status!=='VERIFIED'&&p.status!=='REVERSED'&&p.status!=='REJECTED').length};
  return NextResponse.json({summary,statements:headers.data,lines:rows,payments:payments.data,decisions:decisions.data,lastBankUpdate:header.period_end,stale:header.period_end<new Date(Date.now()+3600000).toISOString().slice(0,10),caveat:'Suggestions are not approvals. Parent attachments are claims, not proof of bank receipt. Split deposits, cash batches, reversals and non-fee credits require specialist review.'});
}
const Input=z.discriminatedUnion('action',[
 z.object({action:z.literal('IMPORT'),division:z.string().min(1),account:z.string().trim().min(2).max(120),start:z.string().date(),end:z.string().date(),opening:z.number().finite(),closing:z.number().finite(),filename:z.string().min(1).max(200),csv:z.string().min(1).max(2097152)}),
 z.object({action:z.literal('MATCH'),division:z.string().min(1),line:z.string().uuid(),payment:z.string().uuid(),note:z.string().trim().min(5).max(1000)})
]);
export async function POST(request:NextRequest){
 if(Number(request.headers.get('content-length')??0)>2400000) return NextResponse.json({error:'File too large.'},{status:413});
 let raw;try{raw=await request.json();}catch{return NextResponse.json({error:'Invalid request.'},{status:400});}
 const parsed=Input.safeParse(raw);if(!parsed.success)return NextResponse.json({error:'Check all required fields.'},{status:400});
 const i=parsed.data;const result=await requirePortalAccess(i.division,['finance.reconcile']);if(!result.ok)return result.response;
 const {access:a}=result;
 if(i.action==='MATCH'){
  const {error}=await a.supabase.rpc('upwa_match_statement_line',{p_line:i.line,p_payment:i.payment,p_note:i.note});
  return error?NextResponse.json({error:'Match refused. Use an independent reviewer, a verified payment of the same amount, and an unused bank credit.'},{status:409}):NextResponse.json({saved:true});
 }
 if(!a.divisionId)return NextResponse.json({error:'Select a specific division before importing.'},{status:400});
 try{
  if(Buffer.byteLength(i.csv)>2097152)throw new Error('CSV must be at most 2 MB.');
  const lines=parseStatement(i.csv);
  if(i.start>i.end||lines.some(l=>l.date<i.start||l.date>i.end))throw new Error('All transactions must be within the statement period.');
  const sum=lines.reduce((s,l)=>s+Math.round(l.amount*100),0);
  if(Math.round(i.opening*100)+sum!==Math.round(i.closing*100))throw new Error('Opening balance plus all credits and debits must equal closing balance.');
  const {data,error}=await a.supabase.rpc('upwa_import_statement',{p_division:a.divisionId,p_account:i.account,p_start:i.start,p_end:i.end,p_open:i.opening,p_close:i.closing,p_filename:i.filename,p_csv:i.csv,p_hash:createHash('sha256').update(i.csv).digest('hex'),p_lines:lines});
  if(error)return NextResponse.json({error:'Import refused. Check duplicate files/references and your reconciliation permissions. No partial import was saved.'},{status:409});
  return NextResponse.json({id:data},{status:201});
 }catch(e){return NextResponse.json({error:(e as Error).message},{status:400});}
}
