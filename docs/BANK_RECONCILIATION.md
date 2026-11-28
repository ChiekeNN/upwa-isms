# Real-record bank reconciliation

## Deployment prerequisites

Apply `supabase/migrations/20261128010000_statement_reconciliation.sql` after
all existing migrations, using the normal reviewed database release process.
Back up the database and check for existing duplicate `matched_payment_id`
values before deployment: the unique index deliberately refuses such data.
The migration revokes direct authenticated writes on existing bank statement
and reconciliation tables; review any external consumers before applying it.
No production migration has been applied or integration-tested by this change.

## Implemented workflow

1. Sign in to the authenticated portal, not the President's demo portal.
2. Open Finance or Command Console and scroll to **Bank reconciliation · live records**.
3. Choose a specific division. A user with `finance.reconcile` imports the bank
   CSV with account identifier (use bank name and masked suffix, never credentials),
   period and opening/closing balances.
4. CSV contract: `date,reference,description,amount`; dates ISO YYYY-MM-DD,
   decimal NGN amounts without thousands separators; credits positive, debits
   negative. Export/convert a copy from the bank and retain the bank original.
   This is NOT a bank-authenticity check. The importer remains accountable for
   the source. All credits/debits must explain the opening/closing balances.
5. Preview the CSV; import validates up to 5,000 lines / 2 MB, rejects duplicate
   references and files, then atomically stores private original CSV and lines.
6. The panel compares existing payment transactions and parent evidence metadata.
   References and equal amounts produce strong candidates; equal amounts within
   three days produce weaker suggestions. Ambiguous candidates remain visible.
7. Only a VERIFIED payment of exactly the bank credit amount can be linked.
   The reviewer must not be the statement importer or the payment verifier.
   A note is mandatory. The database locks rows, prevents reusing a payment, and
   records an append-only decision. A link does not modify payment verification,
   allocations or issue a second receipt. It never automatically confirms a claim.
8. Existing parent bank-transfer/evidence submission and bursary review workflows
   are reused. Evidence-authorised finance users can open signed private evidence
   from the unlinked-payments list. No public evidence URL is stored in the report.
9. Download original statement (with SHA-256 response header) or JSON review.
   Bank-data freshness, unmatched credits, verified payments without bank links,
   and parent claims awaiting verification are displayed independently.

Imports/decisions have no authenticated update/delete privileges. Bank rows are
writable only through the constrained functions. Reconciliation links are final
in this first release: do not delete source records to correct an error; a
reviewed reversal/correction workflow is a remaining requirement.

## Important limitations / remaining milestones

This is a first, constrained production-code increment, not the full proposed
reconciliation system. Do not call it a complete bank sync or forensic audit.

- No live bank integration, PDF extraction, spreadsheet parsing, OCR or AI
  receipt-authenticity judgement. Never upload bank credentials to the app.
- No one-to-many/many-to-one bank links, partial bank allocations, cash deposit
  batches, reversal adjudication or non-fee credit classification. They remain
  unmatched for specialist review; existing invoice allocations are unchanged.
- Candidates are drawn from payment records created within the statement period.
  A transaction posted outside that period can need a wider/revised review; no
  missing-bank claim is proof of wrongdoing.
- No independent parent-claim ledger is added: existing evidence is attached to
  existing payment transactions. School-issued receipts are not counted as a
  third independent source. Evidence metadata is not the same as OCR analysis.
- The review UI loads the 30 most recent statements and refuses over 5,000
  payment rows rather than presenting silently truncated period totals.
- Original private CSV is retained, not a bank-signed PDF; PDF originals and a
  configurable retention/access-audit policy remain to be implemented.
- No final period sign-off RPC yet. Statements stay IN_REVIEW and must not set
  the executive `reconciledCash` figure until a complete sign-off workflow exists.
- The scheduled President PDF/email still uses demo data. No live-report cron,
  reliable email-delivery journal, notifications or reconciliation SLA alerts
  are implemented here. Existing mail credentials are still required.
- Permission and concurrency behaviour needs database integration tests on an
  isolated Supabase project before production activation.

## Validation

`node tests/reconciliation.cjs` checks CSV validation and deterministic matching.
`npm run typecheck` and `npm run build` check TypeScript and Next compilation.
Before activation, test: unrelated parent isolation; cross-division access;
import rollback; overlapping-file duplicates; importer/verifier self-approval;
two concurrent reviewers using one payment; original download; and stale-data
warnings. These database scenarios are not covered by the pure unit tests.
