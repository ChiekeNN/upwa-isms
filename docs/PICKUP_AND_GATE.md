# Pickup permissions and gate handover — demonstration

## Scope and existing system

The production `/api/portal/pickup` and `/api/portal/gate` routes already model Primary / Early Years pickup permissions and staff verification. This increment adds the missing connected **browser-local demonstration** journey in `/portal`, rather than changing those APIs, applying a schema migration or redirecting the demonstration into sign-in. Existing demo records/photos and production permissions are unchanged.

**Never use this demonstration to authorise a real child’s release.** Selectable household/staff roles are presentation controls, not authenticated guardian permissions or staff authorisation. Photos are not biometric verification; tick boxes cannot establish a person’s identity. Actual safeguarding, verified guardian contact and human checks remain school responsibilities. No real SMS, OTP, push notification or external security alert is sent.

## Guided walkthrough

1. Open **Family Portal**, select a parent/guardian household with an active Primary / Early Years child, and open **Pickup permissions**. Sponsor preview intentionally has no pickup tab. The child filter limits the form, permissions and collection history.
2. Enter a fictional collector’s full name, relationship and phone. Choose a validity start/end in **WAT (UTC+1)** and enter the reason. Choose a bundled fictional Black adult photograph (no setup/upload needed) or upload a fictional JPEG/PNG up to 350 KB. Do not submit genuine identity documents.
3. Submit. The permission is **PENDING_REVIEW**, not active. Requests must belong to the currently linked household; Secondary and inactive pupils are excluded. The start must be today or within 90 days, and the end no more than 30 days after the start (up to 31 inclusive calendar dates). Duplicate overlapping collector/child requests are blocked.
4. Open **Administration → Pickup & gate → Requests & permissions**. Select an active acting staff member. Inspect the collector photo and requested details, and use the **existing school guardian contact** shown separately from the new collector’s phone. Confirm the school contact/safeguarding check (simulated) and enter a review note before approval. Rejection also requires a note. Review decisions and contact-check confirmation are retained; no approved permission is seeded automatically.
5. Open **Gate verification**, find/select the pupil, choose an active school-approved collector, type the name presented in person and confirm both photo comparison and the school’s in-person identity procedure. Do not record sensitive identity document numbers. Click **Check & record demonstration handover**.
6. Missing permission, name mismatch, missing checks, an expired/future/revoked request, changed household linkage, or a repeat same-day handover blocks collection. A valid active pupil + staff + presented-name attempt is retained as **BLOCKED**, with a prominent local alert and instruction to keep the child with staff and escalate. There is no exception-release override. Invalid/incomplete pupil/staff input is rejected before logging.
7. A successful simulation retains the pupil/collector/staff names, staff ID, permission ID, UTC timestamp, WAT collection day, both human-check flags and staff note. There can be only one RELEASED event per pupil/WAT day, even across different collectors or same-event double clicks. Another day within the permission’s validity is a separate collection day.
8. Family and school staff can immediately withdraw/revoke a pending/approved permission with a reason. It disappears from active gate choices; approval cannot revive a withdrawn/rejected request. Existing handover records remain intact. A removed/inactive pupil or changed guardian link fails gate validation even if a screen still shows old information.
9. Open **Handover register** to inspect releases/blocked attempts and download a demonstration PDF. The family tab shows only events for the selected household’s eligible children. Local alerts require manual staff follow-up; no external notification delivery is implemented.

## Data and limitations

- New optional-in-old-snapshots collections initialise empty, without resetting existing financial/family/photo data. Review/revocation and handover history have no ordinary edit/delete action.
- The reducer validates against the latest browser-local state at click time. The store applies related data atomically; a second release in the same React event sees the first and is blocked. Gate activity never changes attendance or financial records.
- Dates are calendar dates in WAT; event timestamps retain UTC. Expiry/family linkage is checked again at handover, not trusted from an earlier screen. The browser’s clock is not a trusted production time source.
- History is local, not tamper-resistant or backed up. Reset clears it; the existing storage warning indicates session-only state if browser storage is full. Data URLs and bundled sample photos are not private production storage.
- Live integration, authenticated guardian pickup rights, role enforcement, custody/legal restrictions, transport/off-site workflows, emergency approvals, offline conflict handling and real notification escalation remain future work before real use. Secondary pickup remains out of scope, consistent with the current live route.

## Validation

`npm run test:pickup` covers family/age-group isolation, fail-closed empty scope, request/approval/rejection, date ranges and WAT boundaries, photo constraints, verified-contact acknowledgement, current guardian links, revocation, missing checks, name mismatch, duplicate and next-day collections, immutable history and old-snapshot migration. React-rendered tests cover photo request → school approval → gate block → handover → duplicate block → parent revocation, plus real-provider same-event atomic release. Family regressions verify the pickup tab is absent in sponsor mode.

Also run family/finance/reconciliation/photo/staff regressions, TypeScript and production build. These checks are not a real-browser visual/accessibility assessment, physical safeguarding test or production security certification.
