# Sibling transfers and cash deposits — demonstration release

This is browser-local demonstration functionality at `/portal`, not a bank connection, production authorisation or an applied database migration. Existing households, family receipts, single-invoice evidence and seeded reconciliations are preserved.

## Family transfer walkthrough

1. Open **Family Portal → Fees & payments** for a household with children.
2. Choose **Allocate family transfer**, enter the total and allocate positive amounts to one or more household invoices. Partial invoice payments are supported. Allocations must total the transfer exactly, to the kobo. Confirmed balances and existing pending claims constrain availability.
3. Enter one bank reference, sender, bank, transfer date and a sample PDF/JPEG/PNG up to 350 KB. Evidence is retained once on the batch. Each invoice receives a pending allocation, not a confirmed receipt or settled balance.
4. Open **Bursary → Grouped transfers & cash** or **President’s Office → Money trail**. For a fully simulated walkthrough, download the clearly labelled sample bank-credit CSV and import it through Money trail’s statement importer. This generated CSV is not independent bank evidence.
5. Select the unused bank credit with the exact reference and full amount, choose a simulated reviewer and enter a note. The credit must be dated on or after the transfer. Confirming updates all allocations and the bank-credit link together; confirmed receipts and family balances then update. No second bank transaction is created.
6. Rejecting keeps evidence and history, rejects the allocation claims and does not touch the credit. A corrected submission must use a new reference; correction/reversal of an approved batch remains future work.

## Cash deposit walkthrough

1. Record one or more **confirmed CASH BURSARY** payments against invoices in Bursary. Seeded cash is already banked and is not offered again.
2. Choose **Prepare cash deposit batch**, select available receipts, enter the deposit reference/date/bank/depositor and attach a sample slip. Receipts after the deposit date, receipts already linked to bank credits and receipts reserved by another open/approved batch are unavailable.
3. Import an exact-total/reference sample bank credit in Money trail. Select an independent simulated accountant or President reviewer, enter the review note and confirm.
4. Existing fee payments and receipts stay unchanged. One bank credit links all selected receipts; banking cash is not counted as fresh fee income. Rejection releases the cash receipts for a new batch while retaining the original evidence/history.
5. Cash integrity checks use linked receipts, not only coincident dates/amounts. A later deposit clears the unbanked amount but retains a late-banking finding. Old seeded cash aggregates are upgraded to explicit multi-receipt links only when the IDs/date/total agree.

## Controls and limitations

- Atomic pure validation/transformation updates payments, batches and credits together; validation failure does not mutate the source state. Duplicate references/receipts and over-allocation are blocked. Kobo arithmetic avoids allocation rounding drift.
- Batch allocations are excluded from the individual pending-payment confirmation queue. Grouped or bank-linked receipts cannot be independently edited/deleted in the ordinary bursary actions; related invoices are also protected against deletion.
- Batch reports include allocation IDs/receipts and decision history. Original evidence can be downloaded. A bank match never proves an actual transfer in this demonstration.
- Reviewer roles are selectable simulation roles, **not authenticated segregation of duties**. No real bank call, private storage, database/RLS enforcement, signed audit log, OCR or actual money movement is implemented.
- Browser reset clears this local evidence/history. Evidence files may exceed remaining browser storage; the existing persistence warning indicates session-only state. Do not upload genuine financial/private documents.
- Exact full-credit matching only: bank charges, part deposits, refunds, reversals, corrections and reconciliation-period sign-off are separate future increments.

## Tests

`npm run test:payment-batches` covers household isolation, exact allocation totals, invalid dates, duplicate references, pending/confirmed balance behaviour, immutable validation, atomic whole-batch approval/rejection, reference/amount match failures, independent simulated review, receipt reuse prevention, late cash banking, legacy cash links, no double-counted cash income, and React-rendered family/cash form-to-review interactions.

Also run `npm run test:family`, `node tests/reconciliation.cjs`, `node tests/profile-photos.cjs`, `node tests/staff-directory.cjs`, `npm run typecheck` and `npm run build`. React-renderer checks are not a real-browser, live bank or production security test.

## Completed-period review (demonstration)

Bursary → Grouped transfers & cash and President’s Office → Money trail now include **Reconciliation-period review**. Select a completed date range, inspect exceptions and enter a review note. A simulated independent accountant/President can record a hold decision or sign off when no exceptions remain. Empty periods and today/future end dates cannot be signed off.

Blocking exceptions cover pending payment/batch claims, unmatched/part-matched bank credits, confirmed receipts missing a unique matched bank link, invalid amounts, missing pupil invoices, overpaid invoices, reused receipt links, bank-credit allocation discrepancies, credits predating their receipts and receipts banked after the selected period. Bank and fee-ledger totals are displayed separately: deposit timing means they need not be equal.

Each decision retains the exact financial source snapshot, period totals, exception list, reviewer role and note. Later financial changes (including backdated edits/deletions or changes outside the selected dates) visibly mark prior decisions as requiring re-review. Earlier decisions are retained, and a PDF review report can be downloaded. Evidence file contents are not included in the financial snapshot. The summary is recomputed and compared at submission to reject stale approvals.

This is **not a ledger lock, secure audit signature, authenticated separation of duties or production accounting certification**. Browser reset still clears local history. Corrections, reversals, refunds, charges and authenticated live period closing remain future work. Run `npm run test:period-review` for pure and React-rendered review/exception/snapshot regression checks.
