import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requirePortalAccess } from '@/lib/auth/portal-access';
export async function GET(request:NextRequest){
 const id=z.string().uuid().safeParse(request.nextUrl.searchParams.get('id'));
 if(!id.success)return NextResponse.json({error:'Invalid statement.'},{status:400});
 const result=await requirePortalAccess(request.nextUrl.searchParams.get('division')||'ALL',['finance.read','finance.reconcile','executive.read']);
 if(!result.ok)return result.response;
 const {data,error}=await result.access.supabase.from('statement_imports').select('original_csv,sha256,division_id').eq('reconciliation_id',id.data).maybeSingle();
 if(error||!data||(result.access.divisionId&&result.access.divisionId!==data.division_id))return NextResponse.json({error:'Statement not found.'},{status:404});
 return new Response(data.original_csv,{headers:{'content-type':'text/plain; charset=utf-8','content-disposition':`attachment; filename="statement-${id.data}.csv"`,'cache-control':'private, no-store','x-content-type-options':'nosniff','x-statement-sha256':data.sha256}});
}
