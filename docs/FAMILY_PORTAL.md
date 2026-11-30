# Family Portal — demonstration release

## Access

Open `/portal#family` or **Family → Family Portal** in the demonstration sidebar.
The super admin can preview any sample household and switch between parent /
guardian and finance-only sponsor presentations. No extra account is needed.
These selectors are presentation tools, **not authentication or access controls**.
The entire public demonstration uses fictional browser-local records. Never put
real pupil, medical, custody, payment or identity documents in this sandbox.

## Included sections

1. **Dashboard:** per-child cards, today's recorded attendance, family/child
   balance, pending transfers, open requests and published-report counts.
2. **My children:** linked pupils only, photographs, class/arm/division, house,
   admission details, class teacher where assigned, and guardian contact details.
   No direct editing of school-verified records, custody or medical information.
3. **Fees & payments:** invoices, confirmed-only balances, payment history,
   invoice/statement/confirmed-receipt PDF downloads, sample transfer evidence.
4. **Results & attendance:** saved published report snapshots, PDF downloads,
   attendance history and an absence explanation route. Gradebook drafts are
   never read into the family report display. Early Years publications use a
   teacher-entered developmental narrative instead of numeric marks/rankings.
5. **Notices & calendar:** SENT messages for recognised parent audiences, with
   school-wide family events. Drafts, staff-only, PTA-specific and unknown
   audiences are excluded. Targeted class events and read acknowledgements are
   not implemented in this release.
6. **Requests & messages:** fee, academic, welfare, administration, absence and
   correction requests, status tracking and family/school conversation threads.

Sponsor preview includes dashboard, fees and fee enquiries only. It does not
show child profiles, results, attendance, general notices or non-fee requests.
This UI restriction is not a substitute for production RLS/guardian grants.

## Demonstration walkthrough

1. Choose a household (families with more children are listed first); optionally
   select one child or switch to sponsor view to demonstrate restricted screens.
2. Download an invoice under Fees, then submit a sample transfer. Provide amount,
   date, sender, bank reference and a PDF/JPEG/PNG evidence file up to 350 KB.
   File signatures and duplicate references are checked. Evidence preserves the
   original image/page; it is not cropped like a profile photo or analysed by OCR.
3. Open **Bursary → Fees & payments → Awaiting review**. Download evidence and
   confirm or reject it. Confirmation requires an explicit demo-review prompt.
   Only confirmed payments reduce fees and enable a receipt PDF; pending claims
   do not. A family upload does not prove bank receipt. Rejected entries remain
   in history; the family can contact Fees or make a corrected submission using
   the correct distinct bank reference. Resolving incorrect references/reversals
   remains an administrator task, not silent replacement of evidence.
4. Open **Academics → Report cards**. Select a pupil and **Publish to family**.
   Numeric results are snapshotted for the current session/term; Early Years asks
   for a developmental comment. Later gradebook edits do not alter the saved
   publication until it is explicitly republished. One example numeric report per
   eligible household is initially published for the demonstration. Earlier-term
   publications stay visible when retained in the same browser snapshot.
5. In Family Portal → Requests, explain an absence or request a record correction.
   Open **Engagement → Communications → Family service desk**, reply and set
   Open / Awaiting parent / Resolved. Return to the same household to see the
   response and reply. Requests do not automatically alter attendance or records.

Existing browser demo snapshots are upgraded with family requests/publications
without resetting pupils, payments, photographs or other edits. Data remains
local and refresh-persistent if browser storage is available. The existing
storage-full warning applies to documents as well as photos. Reset demonstration
clears these sample requests and uploads. No email/SMS/WhatsApp or actual payment
is sent, and no school database migration is needed for this demo release.

## Not included / production requirements

- Real family authentication, verified household membership, restricted sponsor
  grants, custody-aware permissions, account notification preferences and audit
  controls. Admission numbers must never be used alone to claim a child.
- Online payment provider checkout or bank account instructions in the family
  preview. The UI intentionally displays no invented bank details.
- Multi-child transfer allocations, provider verification/webhooks, true bank
  reconciliation, OCR, evidence correction/reversal adjudication and external
  delivery notifications.
- Pickup passes/authorisations, medical records, consent forms, secure general
  document library, targeted event enrolment and appointment scheduling.
- Private storage, retention/consent policies and storage-backed document links.
- Full developmental rubrics, signed/watermarked report PDFs, report approval /
  withdrawal history, school-head comments and academic progress trend charts.
- Production family authorisation tests and deployment migrations. The existing
  live-bank migration and President live-data scheduled reports remain separate.

## Checks

`npm run test:family` runs pure data/workflow checks plus React-rendered UI
interaction tests. These cover family scoping, invalid/duplicate transfers,
confirmed-only balances, immutable report snapshots, migration preservation,
parent notice audiences, sponsor screen restrictions, request/reply round trips,
and sample evidence → bursary review → confirmation and receipt state.

Also run `npm run typecheck`, the existing demo test scripts, and `npm run build`.
The UI interaction tests use a React renderer, not a real browser or live bank.
