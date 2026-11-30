# Consent slips and parent acknowledgements — demonstration

## Entry points

- **Engagement → Consent & acknowledgements**: school draft, recipient preview, publication, response register, local reminders and closure.
- **Family Portal → Consent & acknowledgements**: scoped child-specific responses, response history, family PDF and withdrawal of previously given consent. Sponsor preview does not expose this section.

This is browser-local demonstration functionality, not authenticated guardian consent, a legal electronic signature, email/SMS delivery or production safeguarding authorisation. Typed responder names and staff selectors are presentation controls. Use fictional data only; do not enter medical, custody or other sensitive details.

## Guided walkthrough

1. Select an active acting staff member. Create either:
   - **Specific consent**: requires the family to explicitly choose agree or decline. No agree choice is preselected.
   - **Read acknowledgement**: records that the notice was read; never implies agreement, activity consent or permission.
2. Enter a title, complete plain-text wording and a deadline within the next year. Deadlines are inclusive WAT calendar dates (UTC+1), through 23:59:59 on the displayed day.
3. Target all active pupils, a class (all arms), or named active children. Named targeting can cover siblings or any selected group. Save the unpublished draft. Drafts can be edited; nothing is visible to families yet.
4. Inspect the wording and recipient names. Confirm the wording/type/deadline/audience preview before publishing. Each recipient must be an active pupil with an existing linked guardian. Publication freezes the wording and recipient household snapshot. Published/closed wording cannot be edited in place: close the old slip with a reason and publish a new one when wording changes.
5. Preview the correct household in Family Portal, open Consent & acknowledgements and respond independently for each child. Select agree/decline for consent or read acknowledgement for a notice, enter/review the responder name and confirm the full wording was read. Submitting a response for one sibling does not respond for another.
6. Return to the school register. Filter all recipients, awaiting-first-response recipients or changed-family-link/withdrawn-consent follow-up. Totals distinguish consent, decline, withdrawal and read acknowledgement. A missing response **never** implies consent. Current-link consent counts exclude recipients whose guardian/pupil link is no longer valid.
7. Enter a public reminder message and **Record local reminder — not sent**. Only currently linked recipients awaiting their first response are included; declined/withdrawn/acknowledged responses are not treated as non-responses. One reminder per slip/WAT day is recorded. These local reminders appear on the relevant family slip and in school history; they do not send emails/SMS or schedule an automated delivery. Overdue reminders do not reopen the response deadline.
8. Families can change agree/decline before the deadline while the slip is published; earlier responses remain in append-only UI history. Exact duplicate responses are rejected rather than generating duplicate history.
9. School staff can close a published slip with a reason. New responses then stop, as they do when the WAT deadline passes. Families may **withdraw previously agreed consent even after deadline/closure**, with a reason and reading confirmation. Withdrawal is not a guarantee that an already completed activity can be undone: contact the school directly for time-sensitive changes. A read acknowledgement cannot be converted into consent or withdrawn as though it were consent.
10. Download a family-scoped slip/response PDF or a school response-register PDF. The current response and wording remain visible after closure, with history retained in the workspace.

## Scope and safety boundaries

- Family visibility requires the originally published guardian and a current active pupil/guardian link. Changed links are flagged for school follow-up; slips are not silently reassigned to a new household. Family projections remove other recipient IDs and school-only draft/closure history. School snapshots retain original recipient names for audit visibility.
- Selectable staff roles and household previews are not authentication or production authorisation. Only a simulated family response action records consent; school publication/reminders never create family agreement. No bulk-agree action exists.
- The reducer revalidates current status, household, response type and WAT deadline at submission. Same-event duplicate submissions use the store’s current state and do not create duplicate responses.
- New collections initialise empty in old snapshots without resetting financial, pickup or photo data. There is no ordinary delete/overwrite action for published content or prior responses. Local browser storage is not tamper-resistant; reset clears it and storage quota warnings still apply.
- No actual reminder dispatch, trusted signing timestamps, verified parental rights, legally reviewed wording, document attachments, consent-based gate/medical automation or production database/RLS changes are included. Real delivery, identity/access controls, retention policy, legal review and live integration are required before real use.

## Validation

`npm run test:consent` covers draft/publication lifecycle, immutable published wording, class/named/all audiences, household isolation, WAT deadline boundaries, no implied/default consent, targeted local reminders, changed family links, append-only response changes, closure/withdrawal, acknowledgement distinction, old-snapshot migration and React-rendered school/family round trips. A real-provider test verifies same-event duplicate response protection. Family regression tests verify the tab is hidden for sponsor mode.

Also run the existing family, pickup, settlement/correction/period/batch, reconciliation, photo and staff tests, TypeScript and production build. These checks are not a real-browser visual/accessibility audit, legal assessment or production security certification.
