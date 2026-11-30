# Payment corrections and reversals — browser-local demonstration

Open **Bursary → Grouped transfers & cash → Payment corrections & reversals** (also available in President’s Office → Money trail).

## Included workflows

1. Select a confirmed receipt and inspect the entire affected group before requesting a correction. All linked receipts/credits and confirmed batches are included transitively; this can include other children or other cash receipts.
2. Choose one of:
   - **Remove bank match only:** standalone receipt only. The confirmed fee receipt and invoice balance stay unchanged; the bank credit becomes unmatched. In Money trail, review an exact reference/amount/date match to a confirmed standalone receipt. Grouped match-only corrections are not supported yet.
   - **Reverse fee posting:** reverse every confirmed receipt in the connected group. Original IDs, receipt numbers, amounts and references remain on the records with a REVERSED status. Invoice balances reopen; confirmed fee totals fall. Related batches become REVERSED and retain original evidence and an appended history entry. Bank credits retain their original amounts and become unmatched, not deleted or refunded.
3. Enter a reason (10–1,500 characters). Submission changes no fee postings or bank matches. A pending request reserves receipts from cash-batch preparation and normal payment edit/delete. Pending cash batches must be reviewed/rejected before correction.
4. A simulated independent accountant/President enters a decision note and approves or rejects. The bursary preparer cannot be selected as reviewer. Financial changes after request preparation make approval fail; reject the stale request and prepare a fresh one.
5. Download the review PDF and original financial source JSON from the request. Both approved and rejected requests remain visible. Reviewed receipt records stay protected from normal individual edit/delete.

Pending corrections block period sign-off. Creating/reviewing a correction changes the reconciliation source snapshot, so previous period reviews visibly require re-review. Family receipt PDFs are not available for reversed postings; family history labels them as reversed.

## Important boundaries

- This is not a refund, chargeback, bank instruction or real transfer. No banking API is called, and bank-credit amounts are never reduced by this workflow.
- Simulated independent roles are not actual authentication. Snapshots are local JSON, not tamper-resistant audit signatures. Browser reset clears them; storage quota can leave changes session-only (the existing warning applies).
- Replacing a reversed allocation, changing payment identity/date/amount in place, grouped rematching, bank charges, partial matching and refund disbursement are not implemented. An unmatched original bank credit remains an exception requiring investigation; do not duplicate an actual transfer to clear it.
- Tests: `npm run test:corrections` exercises pure financial invariants and React-rendered request/approval controls. These are not live-bank or real-browser security tests.
