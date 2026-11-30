# Report-card approval workflow — demonstration

## Entry points

- **Academics → Report cards**: select the pupil, submit a report snapshot, review/return corrections, approve and publish.
- **Family Portal → Results & attendance**: only issued family publications appear, with reviewed version/approval metadata for newly reviewed reports. Submitted, returned and approved-but-unpublished snapshots are not exposed here. Sponsor preview remains finance-only.

The workflow extends the existing gradebook, report preview and family publication collections. It removes the old direct school “Publish to family” action; new publications go through validated review transitions. Browser-local snapshots migrate without resetting existing reports, photos, finance, consent or pickup records.

## Walkthrough

1. Save the pupil’s gradebook entries for the current session/term. Numeric reports require one valid component-mark record for every subject returned by the **existing class curriculum helper**. Missing, duplicate, out-of-range or wrong-class/arm rows block submission. Zero is a valid recorded score, not automatically treated as missing.
2. Open Report cards and select the pupil. In **Report-card approval workflow**, select an active class/subject teacher and enter a 20–2,000 character teacher comment. Early Years instead requires a developmental assessment/comment and publishes no numeric rows/ranking.
3. **Submit new report version for review** captures immutable report totals/grades/comment and a source snapshot of pupil, curriculum, term, saved component marks and grading settings. It does not publish anything to families. Only one submitted/approved in-progress version per pupil/session/term is allowed.
4. Select an active academic reviewer (Head Teacher, Principal, Vice Principal, President or Vice President). Enter a review note and either **Approve report version** or **Return for corrections**. The submitting teacher cannot approve their own submission, even if their staff role changes afterwards.
5. Returned versions and correction notes remain visible. Correct the saved gradebook and/or comment, then submit a **new version**. A returned snapshot is not overwritten. A reviewer can also return an approved-but-unpublished version.
6. Approved versions are still hidden from families. An eligible active academic lead/administrator selects **School publisher**, confirms the approved snapshot and chooses **Publish approved report to family**. A current linked guardian is required for family publication.
7. Approval and publication both recheck the source. Changed scores, curriculum/subject names, grading scheme, pupil identity/class/family linkage or session/term block release of a stale version. Return for correction and submit a fresh version; stale approved data is not silently issued.
8. Publication atomically appends the saved approved snapshot to family reports and records the workflow publication event. Previous family publications remain unchanged. Correcting an already-issued report requires another reviewed version, not in-place editing. Families can view/download reviewed versions with approval and publication metadata.
9. School staff can download each version’s snapshot/review-history PDF. Family PDFs retain issued wording, totals and the version’s approval metadata. No email/SMS, signature or verification PIN is generated.

## Existing samples and working previews

Earlier seeded/legacy family reports remain available for continuity, labelled **earlier demonstration sample — approval history not recorded**. The migration does not invent historical approval decisions. New report publications cannot use that legacy seeding path through the school UI.

The large gradebook-style school report is now explicitly a **working preview**, not an approved family publication. Its old hardcoded “signed electronically” names/claims have been removed; suggested comments are labelled drafts. Its print button prints the working preview only. Early Years numeric previews/rankings are suppressed in favour of the developmental assessment workflow. Current-term numeric previews also filter by the current session to avoid mixing previous-session marks.

## Boundaries

- This is a no-sign-in browser-local demonstration. Staff selectors simulate teaching/review/publishing roles; they are not authenticated approval or enforced teaching/class assignments. Typed comments and names are not certified signatures.
- Source comparisons and history use local JSON/state, not tamper-resistant audit signatures, trusted server time, private production storage or a locked gradebook. Reset clears the records; the existing storage quota warning still applies.
- The family snapshot preserves the existing published-report format (subject totals, grades and comment/developmental assessment). Family attendance remains a separate view; approval is not a freeze of the whole attendance module.
- Live schema/RLS, class/division reviewer scopes, authenticated separation of duties, signing/verification, formal grade locking, notification delivery, publication recall and bulk class approval remain future work.

## Validation

`npm run test:report-approval` covers curriculum completeness and valid marks, simulated roles/self-review prevention, return/resubmission versions, stale-source checks before approval and publication, immutable family publications, approved-but-unpublished family invisibility, Early Years developmental snapshots, legacy migration and React-rendered teacher → correction → approval → publication → family view. A real-provider same-event check rejects duplicate publication.

Run the existing family, consent, pickup, settlement/correction/period/batch, reconciliation, profile-photo and staff tests plus TypeScript and production build. These checks are not a real-browser visual audit or production security/academic certification.
