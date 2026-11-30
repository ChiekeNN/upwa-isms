# Bank charges and partial matching — demonstration

Open **Bursary → Grouped transfers & cash → Bank charges & partial matching**, also available in President’s Office → Money trail. No additional sign-in is needed for the demonstration.

## Walkthrough

1. Prepare a family transfer or cash batch, or select an already-confirmed standalone receipt that has no bank match. Ordinary pending single-invoice claims still use the existing bursary review flow; this increment does not change that flow.
2. Import positive bank credits with Money trail’s CSV importer. For a presentation, select a target, enter the proposed charge and download the sample split-credit CSV, then import it in Money trail; this generated file is not independent bank evidence. Example for a ₦100,000 target: one ₦99,950 credit and a ₦50 charge; or credits of ₦40,000 and ₦59,950 with a ₦50 charge.
3. Select the target and one or more whole unused credits dated on/after the transfer/deposit, enter the charge **for this proposal only**, explain the reference differences/charge and attach sample PDF/JPEG/PNG evidence up to 350 KB.
4. Submit for review. Credits are reserved but the fee ledger and bank status do not change at submission. Another simulated role (accountant or President, not the bursary preparer) enters a review note and approves/rejects.
5. Approved credits plus charges below the target total remain **partially reconciled**: bank credits are PART_MATCHED, and the unresolved amount remains visible. A family batch’s allocations all stay pending and do not settle invoices. Confirmed cash/standalone receipts remain income only once, as originally recorded.
6. Submit and review another proposal for the remaining credits. On exact coverage, the entire group is reconciled atomically. Family allocations are confirmed together and receive receipts. Cash payments are not duplicated. Net bank-credit amounts are never increased to gross receipts; no synthetic bank credit is stored.

Different references are deliberate manual matching, not automatic reference inference: reviewers must explain and inspect evidence. Amount-only automatic matching is not introduced.

## History, reports and corrections

- Original bank credits, evidence, proposal reasons and approval/rejection notes are retained. Download evidence and review PDFs from each proposal.
- Incomplete approved partial settlements can be released by a simulated independent reviewer with a reason. Reject a pending proposal first. Release retains approval and release details, returns credits to unmatched status and changes no fee receipts.
- Completed settlements use the existing **whole-group fee reversal** workflow. All approved settlement records become reversed and bank credits return to unmatched; amounts, fee receipt identifiers and evidence remain. Match-only correction of a split/charge group is intentionally blocked.
- Ordinary whole-batch approval/rejection and individual matching/edit/delete cannot bypass reserved settlement records. Partial settlements must be completed or released before a correction request.
- Pending proposals and unresolved bank/receipt links block period sign-off. Source snapshots include settlement decisions, so subsequent changes require re-review. Period review validates the complete credit group plus charges, rather than incorrectly comparing every net credit with the full gross receipt. Charges are attributed to the latest linked credit date of each approved proposal.
- Family transfer history shows approved bank credits, charges and the remaining unresolved balance. Receipt verification lists all linked bank credits. Cash checks use the last deposit date for late-banking exceptions.

## Boundaries

This is browser-local demonstration data with selectable roles, not authenticated segregation of duties or verified bank evidence. No bank call, transfer or refund is made. **Charges are separate reconciliation adjustments, not expense-ledger postings**; expense budgets and expense totals do not change. A live double-entry charge posting workflow remains future work.

Each bank credit belongs wholly to one target; distributing one large bank credit across unrelated targets is not supported. Multiple children’s invoice allocations can already share a family batch. A proposal must contain at least one positive bank credit: charge-only adjustments, refunds, negative-credit matching, OCR, live bank connections and production closing controls remain out of scope.

Local reset clears history, and local storage quota limits still apply. Use sample evidence only. Financial changes after proposal preparation invalidate approval; reject stale proposals and prepare a new review.

## Validation

`npm run test:settlements` covers net credit plus charge, staged credits, invalid dates/amounts, duplicate/stale/role guards, immutable submission/rejection, retained partial-release history, full-group correction integration, no duplicated cash income, atomic sibling confirmation, period checks, and a React-rendered evidence-to-review round trip. It is not a real-browser/live-bank security test.
