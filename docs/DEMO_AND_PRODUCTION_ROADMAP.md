# Agreed demonstration and production improvement backlog

The user wants all of these improvements, with varied photos first. This is a
tracking list, not a claim that unfinished items are implemented or tested.

## Current increment
- [x] Expand the demo headshot library (4 → 14 distinct fictional Black portraits).
- [x] Stable assignments across pupils, staff and parents/guardians; preserve uploads.
- [x] Younger/primary/teenage defaults based on pupil school stage.

## Demonstration readiness
- [ ] Audit every section end to end: View/Add/Edit/Delete, filters, uploads, downloads.
- [ ] Complete three-way money-trail demo, parent evidence, splits and cash scenarios.
- [ ] Review demo/live mode boundaries throughout the app and remove confusing detours.
- [ ] Prepare a guided pupil → guardian → payment → reconciliation → President report flow.
- [ ] Check mobile/tablet layouts and empty/loading/error states.
- [ ] Expand the portrait library further if individual sample identities are required.

## Reconciliation and reporting
- [ ] PDF/image extraction and OCR.
- [ ] One-to-many/many-to-one and partial payment matching, including siblings.
- [ ] Cash collections and deposit batches.
- [ ] Corrections, reversals, final independent period sign-off.
- [ ] Read-only live bank connection (provider/consent setup required).
- [ ] Scheduled President reports sourced from live reconciled data.
- [ ] Configure email provider/verified sender/cron secret and verify delivery.
- [ ] Review/apply/test the production reconciliation migration.

## Before real school data
- [ ] Role, row-level permission and cross-division isolation tests.
- [ ] Authenticated private photo/document storage and access/consent/retention policy.
- [ ] Durable audit trails and independently tested financial approvals.
- [ ] Backups and restore/recovery tests.
- [ ] Privacy controls for children's photographs, medical and financial information.
- [ ] Monitoring: upload failures, stale statements, email failures and cron failures.
- [ ] Real-data migration plan and school-staff acceptance testing.

## Family Portal — first demonstration release
- [x] Six-section super-admin family preview with linked-child filtering.
- [x] Finance-only sponsor presentation.
- [x] Invoice, statement, verified-in-demo receipt and published-report PDFs.
- [x] Sample transfer evidence → bursary review → family payment status.
- [x] Published report snapshots and Early Years developmental narrative publishing.
- [x] Attendance history, parent-targeted notices and family-wide calendar events.
- [x] Family requests and school service desk replies/statuses.
- [ ] Real family login, verified memberships, custody and sponsor permission grants.
- [ ] Pickup, consent, medical and secure document workflows.
- [ ] Provider checkout, multi-child allocations and production evidence storage.
- [ ] Read acknowledgements, targeted events, appointments and report approval history.
See `docs/FAMILY_PORTAL.md` for scope and the remaining production work.

### Grouped payments demonstration increment

- [x] One family transfer allocated to multiple household invoices, with exact totals and pending allocations.
- [x] Full-transfer bank-credit review, atomic allocation confirmation/rejection, confirmed-only receipts/balances.
- [x] Cash-deposit batches reserve existing confirmed cash receipts and link them to one bank credit without creating income again.
- [x] Simulated independent reviewer, original evidence, decision history and downloadable batch report.
- [x] Legacy cash aggregate receipt links and late-banking integrity checks.
- [ ] Production schema/RLS/private evidence, authenticated preparer/reviewer separation and tamper-resistant audit.
- [ ] Charges, partial bank-credit allocation, corrections/reversals/refunds and final period sign-off.

Walkthrough and limitations: [PAYMENT_BATCHES.md](PAYMENT_BATCHES.md).

### Completed-period review demonstration
- [x] Select completed period, inspect unresolved bank/receipt/allocation exceptions.
- [x] Simulated independent hold/sign-off decisions with notes, retained source snapshots and downloadable PDF.
- [x] Detect later financial edits/deletions and require re-review rather than silently preserving approval.
- [ ] Authenticated live close, database-enforced locks, correction/reversal workflow and tamper-resistant audit.

### Reviewed correction/reversal demonstration
- [x] Standalone receipt bank-unmatch request with independent simulated review.
- [x] Whole-connected-group fee reversal preserving receipt IDs, original source snapshots, batch evidence/history and bank-credit amounts.
- [x] Stale-request protection, rejected-request history, report/source downloads, period-review invalidation and reversed family receipt labels.
- [ ] Replacement allocations/grouped rematching, partial matching and charges.
- [ ] Refund disbursement, authenticated review and production audit/ledger controls.

See [FINANCE_CORRECTIONS.md](FINANCE_CORRECTIONS.md) for the exact scope and limitations.

### Bank charges / partial matching demonstration
- [x] Multiple whole bank credits allocated to one pending family/cash batch or unmatched confirmed standalone receipt.
- [x] Reviewed charge adjustments separate from net bank credits and fee income; explicit unresolved balances.
- [x] All-or-nothing sibling confirmation, unchanged cash receipts, reserved credits, stale-review guards, partial-release history and completed-group reversal integration.
- [x] Family progress, period-review validation/reporting, evidence and review downloads.
- [ ] Live double-entry charge expense posting, one credit split across unrelated targets, refunds and authenticated bank evidence.

See [BANK_SETTLEMENTS.md](BANK_SETTLEMENTS.md) for the walkthrough and demonstration limits.

### Family pickup / gate demonstration
- [x] Scoped parent collector requests with fictional sample/uploaded photos and WAT validity dates.
- [x] School approval/rejection with existing guardian-contact check and retained review history.
- [x] Active permission lookup, manual photo/identity checks, staff handover record and one release per pupil/WAT day.
- [x] Immediate family/school revocation, blocked-attempt history/local alert and downloadable gate register.
- [x] Sponsor exclusions, household isolation and atomic duplicate-release tests.
- [ ] Live authenticated guardian/staff rights, custody safeguards, private photos, trusted time, audit retention and real escalation delivery.

See [PICKUP_AND_GATE.md](PICKUP_AND_GATE.md). Next family-service increment: consent slips and acknowledgements.

### Consent slips / parent acknowledgements demonstration
- [x] School drafts, class/named/all-pupil targeting, recipient preview and immutable publication snapshots.
- [x] Explicit child-specific agree/decline (no preselected agreement), distinct read acknowledgements, WAT deadlines and response history.
- [x] Outstanding/changed-link follow-up registers, local reminder history (not message delivery), closure and post-closure withdrawal of previously given consent.
- [x] Family/register PDFs, sponsor exclusions, household isolation and atomic duplicate-response checks.
- [ ] Authenticated guardian rights, legally reviewed consent/e-signatures, retention policy, real reminder delivery and live database/security integration.

Walkthrough and limits: [CONSENT_AND_ACKNOWLEDGEMENTS.md](CONSENT_AND_ACKNOWLEDGEMENTS.md).

### Report-card approval demonstration
- [x] Saved teacher submissions, curriculum-completeness checks and developmental Early Years assessments.
- [x] Academic approval/return notes, immutable correction versions and source-change guards.
- [x] Separate approved-version publication, family approval/version metadata and preserved historical publications.
- [x] Remove direct publication bypass and fake working-preview signatures; retain clearly labelled legacy samples.
- [ ] Authenticated teacher/reviewer class/division scopes, grade locks, certified signatures/PINs, live schema/security and delivery.

Walkthrough: [REPORT_CARD_APPROVAL.md](REPORT_CARD_APPROVAL.md).
