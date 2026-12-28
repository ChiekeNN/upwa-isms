# UPWA International Schools — Information & Data Request Checklist

**For:** UPWA International Schools (Registry, Bursary, Academics, Admissions, Safeguarding)
**From:** Website & portal development (Jojuni Technologies Limited)
**Purpose:** Supply the records the UPWA-ISMS portal needs so it can run on real school data instead of demonstration data.
**Version:** 1.0

---

## How to use this document

- Every line is a **checkbox**. Tick it when the item has been supplied **and accepted** into the portal.
- Each item carries a **priority**:
  - **[P1] Launch-blocking** — the portal cannot go live without it.
  - **[P2] Needed for full function** — the portal works, but a whole section stays empty or manual.
  - **[P3] Later / nice to have** — historical depth, dashboards, executive reports.
- Each section names the **admin area** that consumes the data, so the school can see why it is being asked.
- **Order matters.** Data must arrive in the dependency order in Part 1, because the portal refuses to import a pupil into a class that does not exist yet.
- One line in this document = one decision, one file, or one confirmation. If something does not exist at the school, write "not applicable" against it rather than leaving it blank.

---

## Ground rules (agree these before sending anything)

- [ ] **Name one data owner** — a single staff member who compiles, checks and signs off everything. Without this, versions conflict.
- [ ] **Name one approver** — the person with authority to release pupil, financial and medical data (President / Head Teacher / Principal / Bursar).
- [ ] **Agree the transfer method** — see Appendix B. No child data over WhatsApp groups or personal email.
- [ ] **Agree the format** — Excel/CSV for lists, PDF for statements and signed documents, JPG/PNG for photos. Templates are in Appendix A.
- [ ] **Agree a deadline per section**, not one deadline for everything.
- [ ] **Confirm the cut-off date** — the date on which the school's snapshot is "true". Anything that changes after that date is a correction, not a new import.
- [ ] **Agree who maintains it afterwards** — the portal is only as good as the register that feeds it.

---

# PART 1 — Dependency order and the launch-blocking set

Data must be delivered in this sequence. Each step depends on the one before it.

| # | Deliverable | Blocks | Priority |
|---|---|---|---|
| 1 | School identity, logo, address, contacts | Everything branded | **P1** |
| 2 | Divisions, sections, class list, arms, houses | Pupils, fees, results, timetable | **P1** |
| 3 | Current session and term with exact dates | Results, invoices, attendance | **P1** |
| 4 | Subject list per division | Timetable, results | **P1** |
| 5 | Staff register + who gets which portal role | All approvals, all logins | **P1** |
| 6 | Pupil master register | Family portal, results, fees | **P1** |
| 7 | Parent/guardian register + child links | Family portal, messaging, pickup | **P1** |
| 8 | Fee structure for current term | Invoicing | **P1** |
| 9 | Current-term invoices / balances per pupil | Fee tracking, statements | **P1** |
| 10 | Payment history with bank references | Receipts, reconciliation | **P1** |
| 11 | Approved school bank account(s) | Payment instructions to parents | **P1** |
| 12 | Approval authority list (who signs what) | Expense/fee/report controls | **P1** |
| 13 | Safeguarding set: medical, consent, pickup | Gate, care, family trust | **P1** |
| 14 | Bank statements (monthly) | Reconciliation workspace | **P2** |
| 15 | Historical results & attendance | Report cards, trends | **P2** |
| 16 | Expenses, cash handling, payroll categories | Bursary controls | **P2** |
| 17 | Admissions cycle + documents | Online applications | **P2** |
| 18 | Website content, news, gallery, prospectus | Public site | **P2** |
| 19 | Donations, scholarships, campaigns | Donation module | **P3** |
| 20 | Executive/President report definitions | Board reporting | **P3** |

**Minimum to switch the portal on with real data: items 1–13.**

---

# PART 2 — Detailed checklist by admin section

## 1. School identity, branding and settings
*Consumed by: Portal settings, website header/footer, all PDFs and receipts*

- [ ] **P1** Legal/official school name, plus the short name used on receipts and reports
- [ ] **P1** Full address of each campus, with the one to print on official documents
- [ ] **P1** Main telephone line(s), WhatsApp line, official email addresses (general, bursary, admissions)
- [ ] **P1** School crest / logo — high-resolution PNG with transparent background
- [ ] **P2** Motto, founding year, short "about" paragraph (2–3 sentences) for the public site
- [ ] **P2** Brand colours (hex codes if known) and preferred fonts
- [ ] **P2** Social media handles and links
- [ ] **P2** Office hours and the correct contact for each type of enquiry
- [ ] **P2** Official bank details as they should appear on fee letters (see section 14)
- [ ] **P3** Accreditation / affiliation details to display

## 2. Divisions, sections, classes, arms and houses
*Consumed by: Admin → Academics → Classes; pupil placement; fee schedules; results*

- [ ] **P1** Confirm the two divisions the system models: **Early Years & Primary** and **Secondary**
- [ ] **P1** Complete class list for each division, in progression order — e.g. Crèche, Pre-Nursery, Nursery 1–2, Primary 1–6, JSS 1–3, SSS 1–3
- [ ] **P1** Which classes actually exist **this term** (a class that exists on paper but has no pupils should not be created)
- [ ] **P1** Arms per class (A, B, C…) and how many pupils are in each arm
- [ ] **P1** Sections/units used internally (e.g. Early Years, Lower Primary, Upper Primary) if the school groups classes
- [ ] **P2** House system — house names and each pupil's house
- [ ] **P2** Which division each class belongs to, where a class straddles a boundary
- [ ] **P2** Class teacher for every class and arm

## 3. Academic calendar: sessions, terms, holidays, events
*Consumed by: Admin → Academics → Calendar; results; invoicing; attendance*

- [ ] **P1** Current session name exactly as the school writes it (e.g. "2025/2026")
- [ ] **P1** Exact **start and end dates** of the current session
- [ ] **P1** Exact dates of each term in the current session, and which term is current
- [ ] **P1** Next session's dates, if already approved
- [ ] **P2** Resumption and closing dates for each term
- [ ] **P2** Public holidays and school closures within the session
- [ ] **P2** Examination periods, mid-term break, PTA meetings, speech day, sports day, excursions
- [ ] **P3** Prior sessions (2–3 years) with term dates, for historical report cards

## 4. Pupil master register
*Consumed by: Admin → People → Pupils; Family Portal; results; fees; gate*

One row per pupil. This is the single most important file in the request.

- [ ] **P1** **Admission number** for every pupil, in the school's own format (must be unique and stable — it becomes the pupil's permanent ID)
- [ ] **P1** Surname, first name, middle/other name — spelled as on official records
- [ ] **P1** Date of birth (YYYY-MM-DD)
- [ ] **P1** Gender
- [ ] **P1** Current class and arm
- [ ] **P1** Enrolment status: active, graduated, transferred, withdrawn
- [ ] **P1** Date of admission / date joined the school
- [ ] **P1** Boarding or day pupil
- [ ] **P2** Home address and state of origin
- [ ] **P2** House
- [ ] **P2** Previous school (for transferred pupils)
- [ ] **P2** Passport photograph for each pupil — consistent size, named by admission number
- [ ] **P2** Household/grouping key so siblings are visibly one family (can be the guardian reference in section 5)
- [ ] **P3** Any pupil who has left mid-session, with the leaving date and reason

> Tell us if the school has duplicate admission numbers or re-uses numbers — that must be resolved before import.

## 5. Parent / guardian register
*Consumed by: Admin → People → Parents/Guardians; Family Portal logins; messaging*

One row per adult, not per child. An adult with three children appears once and is linked three times.

- [ ] **P1** Title (Mr, Mrs, Miss, Dr, Chief, Alhaji, etc.) and full name
- [ ] **P1** Relationship to the child: mother, father, guardian, aunt, uncle, other
- [ ] **P1** Primary phone number (the number the school actually reaches them on)
- [ ] **P1** Email address — this becomes the family portal login, so it must be one the parent reads
- [ ] **P1** Which children this adult is responsible for (see section 6)
- [ ] **P1** Who is the **primary payer** for each child
- [ ] **P1** Who is **authorised to collect** each child
- [ ] **P2** Alternate/second phone number and WhatsApp number
- [ ] **P2** Occupation and employer
- [ ] **P2** Residential address
- [ ] **P2** Preferred contact channel: SMS, email, WhatsApp, phone call
- [ ] **P2** Second guardian for the same child, where both parents are involved
- [ ] **P2** Sponsor or scholarship body paying on a child's behalf, with contact details
- [ ] **P2** Any adult **not** permitted to collect or receive information about a child (custody or court order) — supply the restriction, not the court documents
- [ ] **P3** Language preference for communication

> Do not send copies of parents' ID documents unless the school's own policy requires it. The portal needs contact details, not identity papers.

## 6. Family links: child ↔ guardian, siblings, sponsors, custody
*Consumed by: Family Portal (one household, several children); pickup authorisation*

- [ ] **P1** A link table: admission number ↔ guardian ↔ relationship ↔ primary payer (yes/no) ↔ may collect (yes/no)
- [ ] **P1** Confirmation of which children share a household, so one payment can be split across siblings
- [ ] **P2** Custody or access restrictions, stated plainly: who may not collect, who may not be contacted
- [ ] **P2** Delegated collectors beyond the parents — name, relationship, phone, and whether they are standing or one-off
- [ ] **P2** Sponsor relationships: sponsor pays for which child, which fees, and whether the sponsor may see the child's report
- [ ] **P3** Emergency contacts per child (name, relationship, two phone numbers)

## 7. Staff register and portal roles
*Consumed by: Admin → People → Staff; every approval in the system; staff logins*

- [ ] **P1** Staff number for every employee, in the school's own format
- [ ] **P1** Full name, gender, position/job title
- [ ] **P1** Division they belong to (Early Years & Primary, Secondary, or both)
- [ ] **P1** Subjects they teach
- [ ] **P1** Classes they teach, and which class they are class teacher of
- [ ] **P1** Official school email address — this is their login
- [ ] **P1** Phone number
- [ ] **P1** Employment status: active, on leave, ended
- [ ] **P1** Employment/start date
- [ ] **P1** **The portal role each person should hold** (list in section 8)
- [ ] **P2** Photograph for the staff directory
- [ ] **P2** End date for anyone who has left (never delete a leaver — the record must stay for audit)
- [ ] **P3** Qualifications and certifications, if they are to be displayed publicly

## 8. Approval authority and separation of duties
*Consumed by: Finance approvals, fee adjustments, report card approval, reconciliation sign-off, executive reports*

This is the section schools most often skip, and it is the one that makes the portal trustworthy.

- [ ] **P1** Named person(s) for each role: UPWA President, Executive Board members, Primary Head Teacher, Secondary Principal, Bursar/Accountant, Examinations Officer, Admissions Officer, Gate/Security Officer, School Nurse, Content Editor
- [ ] **P1** **Who approves a fee adjustment** (discount, waiver, scholarship, credit) — and confirm it must be a different person from the one who requested it
- [ ] **P1** **Who approves an expense** — and confirm requester ≠ approver
- [ ] **P1** **Who approves exam scores for publication**, and the order: teacher enters → exams officer reviews → principal approves → published
- [ ] **P1** **Who approves a report card** before parents can see it
- [ ] **P1** **Who signs off bank reconciliation** at period end, independent of the person who prepared it
- [ ] **P2** **Who may send bulk SMS/email** to parents
- [ ] **P2** **Who may publish website content** and who approves it
- [ ] **P2** **Who may create or edit pupil records** (registry rights) versus who may only read them
- [ ] **P2** **Who may release a child at the gate** and what the in-person check is
- [ ] **P2** Who at the school takes over as administrator if the named person is absent

## 9. Subjects, teaching assignments and timetable
*Consumed by: Admin → Academics → Subjects / Timetable; results entry; report cards*

- [ ] **P1** Subject list per division, with the school's own subject **codes** (e.g. MTH, ENG, BST) and full names
- [ ] **P1** Which subjects are taught in which class
- [ ] **P1** Which teacher teaches which subject in which class and arm (the assignment list)
- [ ] **P1** Which subjects are examinable vs. non-examinable / developmental
- [ ] **P2** Timetable: day, start time, end time, subject, teacher, room — per class
- [ ] **P2** Period structure (how many periods a day, break times, closing time)
- [ ] **P2** Clubs, sports and extra-curricular activities, if they appear on the site or timetable
- [ ] **P3** SSS subject combinations (Science / Arts / Commercial streams) per pupil

## 10. Assessment, grading and report card rules
*Consumed by: Results → score entry, broadsheet, grading, published reports*

- [ ] **P1** Assessment components and their maximum marks for each division — e.g. CA1 = 20, CA2 = 20, Exam = 60, total 100
- [ ] **P1** Whether Early Years / Crèche use **developmental ratings** (e.g. Emerging / Developing / Secure) instead of numbers, and the exact rating words
- [ ] **P1** The grading scale: grade letter, score band (min–max), remark, per division — e.g. A 70–100 Excellent
- [ ] **P1** Pass mark and promotion criteria
- [ ] **P1** Whether class position / ranking is shown to parents, and the rule for ties
- [ ] **P1** The report card layout the school actually uses — a sample of a real (or redacted) report card, front and back
- [ ] **P2** Behaviour / affective appraisal traits and the rating words used (e.g. Punctuality, Neatness, Honesty)
- [ ] **P2** Standard teacher/head teacher remark banks, if the school uses them
- [ ] **P2** Attendance requirement to sit exams, if there is one
- [ ] **P2** Rules for correcting a published score (who requests, who approves, what parents see)
- [ ] **P3** Nursery/primary narrative report wording examples

## 11. Historical results and attendance
*Consumed by: Results → broadsheet and reports; Family Portal results and attendance tabs*

- [ ] **P2** Last completed term's scores for every pupil and subject, in the component format above
- [ ] **P2** Scores for the term before that, if the school wants trends
- [ ] **P2** Attendance history: per pupil per day (present, absent, late, excused), for at least the current term
- [ ] **P2** The school's attendance rules: when is a pupil marked late, what counts as excused, is absence notified to parents the same day
- [ ] **P2** Any existing report cards issued this session, so the portal can match the school's established format
- [ ] **P3** Two to three prior sessions of results, for longitudinal reporting

## 12. Fees, invoices and outstanding balances
*Consumed by: Admin → Finance → Fee structure / Invoices; Family Portal fees; statements*

- [ ] **P1** Full fee schedule per **class** per **term** for the current term, with each fee as its own line, e.g.:
  - tuition, development levy, books and materials, uniform, examination fee, ICT fee, PTA levy, insurance, transport (by route), feeding/meals, boarding, after-school care
- [ ] **P1** The **amount** of each line in Naira, and the currency confirmed as NGN
- [ ] **P1** The **due date** for each term's fees
- [ ] **P1** Day vs. boarding pricing, where it differs
- [ ] **P1** Which fees are compulsory and which are optional (transport, feeding, after-care)
- [ ] **P1** Per-pupil invoice or opening balance for the current term: what is billed, what has been paid, what remains
- [ ] **P2** Discount and concession policy in numbers: sibling discount (how much, from which child), staff rebate, scholarship, bursary, early-payment discount
- [ ] **P2** Rules for part payment — is it allowed, is there a minimum, does it attract a fee
- [ ] **P2** Late payment rule — late fee, when a child is stopped from sitting exams, when a child is asked to stay home
- [ ] **P2** Refund and withdrawal policy — what is refundable, what is not, notice period
- [ ] **P2** Existing invoice/ bill numbering format, so portal numbers continue the school's series
- [ ] **P3** Historic fee schedules for prior terms (needed to explain old balances)
- [ ] **P3** Optional extras pricing: bus routes with fares, meal plans, holiday coaching, excursions

## 13. Payment history, receipts and unmatched credits
*Consumed by: Admin → Finance → Payments / Receipts; reconciliation; Family Portal receipts*

- [ ] **P1** A payment ledger for the current term: date, payer name, pupil/admission number, amount, channel (bank transfer, POS, cash, Paystack, other), bank reference or teller number, receipt number, and what it was for (term/fee)
- [ ] **P1** The school's existing receipt numbering series and who issues receipts
- [ ] **P1** Confirmation of whether parents may pay by transfer into the school account and submit proof of payment for bursary approval
- [ ] **P2** Unidentified or unmatched bank credits currently sitting in the school account — date, amount, reference, sender name. These are the first thing the reconciliation workspace needs
- [ ] **P2** Advance payments or credits already on family accounts
- [ ] **P2** Bounced or reversed payments and how they were handled
- [ ] **P2** Cash collection practice: who collects, receipt book used, when cash is banked, how a deposit batch is evidenced
- [ ] **P3** Prior sessions' payment history, if old balances must be visible to parents

## 14. Bank accounts, payment gateway and settlement
*Consumed by: Admin → Finance → Bank accounts; parent payment instructions; donations*

- [ ] **P1** The school's approved fee-collection bank account: bank name, account name, account number, branch — plus a scanned letter or screenshot confirming it
- [ ] **P1** Any second account used for donations or operations, with its purpose stated
- [ ] **P1** Written confirmation of **which** account parents should pay into, so no wrong account is ever published
- [ ] **P1** Who at the school approves a bank account before it can be shown to parents
- [ ] **P2** Paystack / Flutterwave merchant details and **who owns those accounts** — do **not** email secret keys; see Appendix B
- [ ] **P2** The settlement account the gateway pays into and the settlement schedule
- [ ] **P2** Gateway fee/charge policy: does the school absorb it or does the parent pay it
- [ ] **P2** Bank charges on transfers, and how they are recorded
- [ ] **P3** POS terminal details and merchant IDs

## 15. Bank statements for reconciliation
*Consumed by: Admin → Finance → Bank reconciliation / settlements / period review*

- [ ] **P2** Monthly bank statements (PDF or CSV) for every collection account, for the periods to be reconciled
- [ ] **P2** Opening and closing balance for each statement period
- [ ] **P2** Confirmation of the statement format the bank issues, so imports are repeatable
- [ ] **P3** Any existing reconciliation spreadsheet the bursary uses today — this reveals the school's own matching rules
- [ ] **P3** Third-party statements: POS provider settlements, gateway settlement reports

## 16. Expenses, payroll and cash handling
*Consumed by: Admin → Finance → Expenses; ledger; President's report*

- [ ] **P2** Expense categories the school actually uses, mapped to: payroll, diesel, utilities, teaching materials, stationery, maintenance, repairs, remittances, other
- [ ] **P2** Payroll summary — total monthly staff cost per division (individual salary details are **not** required by the portal)
- [ ] **P2** Recurring monthly costs: diesel, power, water, internet, waste, security
- [ ] **P2** Remittances the school makes to any parent body, board or owner
- [ ] **P2** Who authorises spending today, and at what limit
- [ ] **P3** Current-term expense records with payee, amount, date, category, and supporting document
- [ ] **P3** Petty cash float and how it is accounted for

## 17. Donations, scholarships and campaigns
*Consumed by: Donations module; website donation pages; President's report*

- [ ] **P3** Existing scholarship or bursary schemes — name, criteria, number of beneficiaries, value, who approves
- [ ] **P3** Active fundraising campaigns — title, purpose, target amount, start/end
- [ ] **P3** Historical donation records, **only** where the donor has agreed to be named
- [ ] **P3** Donor naming policy — anonymous, named, or donor's choice
- [ ] **P3** Whether donation receipts must be issued and by whom

## 18. Admissions
*Consumed by: Admin → Admissions; public application form*

- [ ] **P2** Admission cycles the school runs, and the class each cycle feeds
- [ ] **P2** Application fee amount and how it is paid
- [ ] **P2** Open and close dates for applications
- [ ] **P2** Entrance examination date, time and venue, and how applicants are invited
- [ ] **P2** Required documents: passport photograph, birth certificate, previous report, transfer certificate, others
- [ ] **P2** The offer/acceptance process: what a family must do and pay to secure a place, and by when
- [ ] **P2** Waiting list policy and rejection/decline wording
- [ ] **P3** Existing applications in progress this cycle, if they should be migrated
- [ ] **P3** Admissions brochure, prospectus and fee summary for the public site

## 19. Safeguarding: medical, consent, pickup and daily care
*Consumed by: Medical alerts, consent register, pickup & gate, daily care logs*

Handle this section through the named safeguarding officer only.

- [ ] **P1** Per-pupil medical alerts: allergies, asthma, epilepsy, chronic conditions, and the action staff must take
- [ ] **P1** Medication the school administers, with dosage instructions and parental authorisation
- [ ] **P1** Consent to emergency medical treatment, per pupil, with the date given and by whom
- [ ] **P1** Emergency contact per pupil: name, relationship, two phone numbers
- [ ] **P1** Pickup authorisation list per pupil: who may collect, relationship, phone, and whether photo ID is held
- [ ] **P1** Written confirmation of any person **barred** from collecting a child
- [ ] **P2** Photograph of each approved collector, for gate verification
- [ ] **P2** Photo and media consent status per pupil: may the child's image appear on the website, social media, prospectus, or not at all
- [ ] **P2** Existing consent slips the school uses, so wording is reused rather than invented
- [ ] **P2** Immunisation record status, if the school holds it and wants it visible to staff
- [ ] **P2** Daily care practice for Early Years/Crèche: what is logged (meals, naps, toileting, health check), and what parents may see
- [ ] **P2** Data the school classifies as restricted (visible to nurse/head only, never to teachers or parents)
- [ ] **P3** Transport arrangements: bus route, pickup point, driver and attendant names and numbers

## 20. Communications and notification templates
*Consumed by: Engagement; SMS/email; consent reminders; President's brief*

- [ ] **P2** Today's messaging channels and the sender IDs/shortcodes in use
- [ ] **P2** Who may send to all parents, and the approval step
- [ ] **P2** Existing templates: fee reminder, absence notice, resumption notice, event invitation, results published, emergency alert
- [ ] **P2** Standard wording for fee reminders (first, second, final)
- [ ] **P2** The school's preferred tone and signature block
- [ ] **P3** Existing broadcast lists or parent groups, and whether they should be retired
- [ ] **P3** Opt-out policy for non-essential messages

## 21. Website content and media
*Consumed by: Public website, CMS, admissions pages*

- [ ] **P2** Existing website content: about us, vision/mission, history, leadership profiles
- [ ] **P2** Academic offering per division — subjects, streams, facilities
- [ ] **P2** Facilities list and campus photographs (with permission to publish)
- [ ] **P2** Recent news items, achievements and events with dates
- [ ] **P2** Gallery photographs, cleared for publication (check consent in section 19 first)
- [ ] **P2** Contact details, map location and directions per campus
- [ ] **P3** Testimonials from parents or alumni, with written permission
- [ ] **P3** Careers/vacancies page content
- [ ] **P3** Alumni section content

## 22. Executive and President reporting
*Consumed by: Executive briefs, weekly report, dashboards*

- [ ] **P3** The reports the President's office wants, and how often — daily close-of-work brief, weekly report, term summary
- [ ] **P3** Who receives each report, by name and email
- [ ] **P3** The key figures they want to see: enrolment by class, collection rate, outstanding fees, expenses, attendance rate, admissions pipeline
- [ ] **P3** The delivery time each report should arrive (the portal runs on West Africa Time, UTC+1)
- [ ] **P3** Any existing management report the school produces today, as a model

## 23. Integration accounts and ownership
*Consumed by: Hosting, database, email, payments, domain*

Not data, but without it nothing goes live. Confirm **ownership**, not just access.

- [ ] **P1** Who owns the school's domain name, and registrar login holder
- [ ] **P2** Who owns the Supabase project and Vercel project (or confirms the developer holds them on the school's behalf)
- [ ] **P2** Who owns the Paystack/Flutterwave account, and who can see settlements
- [ ] **P2** Who owns the school email/Google Workspace account, and whether it can send portal email
- [ ] **P2** SMS provider account and sender ID registration
- [ ] **P3** Google Business Profile, social accounts and who manages them
- [ ] **P3** Written agreement on who holds credentials, and a named successor if that person leaves

## 24. Privacy, legal and data-protection sign-off
*Consumed by: Every record containing a child's name, photo, medical note or money*

- [ ] **P1** Written authorisation to hold pupil, guardian and financial data in the portal, signed by the approver named in "Ground rules"
- [ ] **P1** Confirmation of how the school handles parental consent for holding children's data (Nigeria Data Protection Act / NDPA)
- [ ] **P1** Confirmation that photos of children will only be published where consent exists
- [ ] **P1** Retention rule: how long records are kept after a pupil leaves
- [ ] **P1** Named contact for a parent who asks to see or correct their data
- [ ] **P2** Whether a data-processing agreement is required between the school and the developer
- [ ] **P2** Who may be contacted in the event of a data incident, and within what time
- [ ] **P2** Confirmation that demonstration/sample data is removed before real data is loaded
- [ ] **P3** Any regulatory or board policy that restricts where school data may be stored

## 25. Acceptance testing and final sign-off
*Consumed by: Go-live decision*

- [ ] **P1** Named staff member from each area who will test their section — registry, bursary, academics, admissions, gate, front office
- [ ] **P1** Sample of 10 pupils, 5 families and 5 payments the school agrees are correct, to verify against
- [ ] **P1** Written sign-off that the pupil register matches the school's own register
- [ ] **P1** Written sign-off that opening balances match the bursary's records
- [ ] **P2** Training session scheduled for each staff group
- [ ] **P2** Go-live date agreed, and the date the old spreadsheet stops being used
- [ ] **P2** Named person to send corrections in the first two weeks after go-live
- [ ] **P3** Quarterly review date to re-check data quality

---

# Appendix A — Exact file templates

Save each as **CSV (UTF-8)** or the matching Excel sheet with the header row exactly as shown. One file per section, one row per record. These are the column names the portal's importer reads.

**Sizing rule:** the importer accepts up to **2,000 rows and 2 MB per file**. Split large sets (e.g. all pupils) into one file per class or division.

### A1. Classes — `classes.csv` (load this first)
```
division,section,class_name,sort_order,arm,class_teacher_name
PRIMARY_EARLY_YEARS,Early Years,Nursery 1,3,A,Mrs A. Okoro
SECONDARY,Junior Secondary,JSS 1,11,A,Mr T. Eze
```

### A2. Subjects — `subjects.csv`
```
division,subject_code,subject_name,classes,is_examinable
SECONDARY,MTH,Mathematics,"JSS 1 - JSS 3",YES
PRIMARY_EARLY_YEARS,ENG,English Language,"Primary 1 - Primary 6",YES
```

### A3. Pupils — `students.csv`
Required by the importer: `admission_number, first_name, last_name, class_name`
```
admission_number,first_name,middle_name,last_name,date_of_birth,gender,class_name,arm,house,address,state_of_origin,admission_date,status,student_category,photo_filename
UPWA/2024/018,Chiamaka,Nneka,Obi,2016-03-14,FEMALE,Primary 4,A,Delta House,"12 Aba Road, Port Harcourt",Rivers,2022-09-05,ACTIVE,DAY,UPWA-2024-018.jpg
```
`gender` must be `FEMALE`, `MALE` or `UNSPECIFIED`. `status` must be `ACTIVE`, `GRADUATED`, `TRANSFERRED` or `WITHDRAWN`. Dates as `YYYY-MM-DD`.

### A4. Parents / guardians — `guardians.csv`
```
guardian_ref,title,full_name,relationship,phone_primary,phone_alternate,email,occupation,employer,address,preferred_channel,is_primary_payer
G-0001,Mrs,Ngozi Obi,Mother,08031234567,08037654321,ngozi.obi@example.com,Teacher,Rivers State Ministry,"12 Aba Road, Port Harcourt",EMAIL,YES
```

### A5. Child ↔ guardian links — `family_links.csv`
```
admission_number,guardian_ref,relationship,is_primary_payer,may_collect,custody_note
UPWA/2024/018,G-0001,Mother,YES,YES,
UPWA/2024/018,G-0002,Father,NO,NO,"Court order: may not collect on school days"
```

### A6. Staff — `staff.csv`
Required by the importer: `staff_number, full_name`
```
staff_number,full_name,gender,position_title,division,subjects,classes_taught,phone,email,employment_date,employment_status,portal_role
UPWA/STF/007,Mrs Adaeze Okoro,FEMALE,Class Teacher,PRIMARY_EARLY_YEARS,English,Primary 4 A,08039876543,adaeze.okoro@upwa.example,2019-09-02,ACTIVE,TEACHER
```
`employment_status` must be `ACTIVE`, `ON_LEAVE` or `ENDED`.

### A7. Staff assignments — `assignments.csv`
```
staff_number,class_name,arm,subject_code,assignment_role,session
UPWA/STF/007,Primary 4,A,ENG,CLASS_TEACHER,2025/2026
```

### A8. Fee structure — `fees.csv`
```
division,class_name,student_category,session,term,fee_code,description,amount,currency,due_date
PRIMARY_EARLY_YEARS,Primary 4,DAY,2025/2026,FIRST,TUITION,Tuition,85000.00,NGN,2025-09-30
PRIMARY_EARLY_YEARS,Primary 4,DAY,2025/2026,FIRST,BOOKS,Books and materials,12500.00,NGN,2025-09-30
```
`student_category` is `ANY`, `DAY` or `BOARDING`. One row per fee line, not one row per pupil.

### A9. Invoices / opening balances — `invoices.csv`
```
admission_number,invoice_number,session,term,fee_code,description,amount,due_date,amount_paid,balance
UPWA/2024/018,INV-2025-0451,2025/2026,FIRST,TUITION,Tuition,85000.00,2025-09-30,40000.00,45000.00
```

### A10. Payment history — `payments.csv`
```
payment_date,admission_number,payer_name,amount,channel,bank_reference,receipt_number,session,term,invoice_number,evidence_filename
2025-09-12,UPWA/2024/018,Ngozi Obi,40000.00,BANK_TRANSFER,GCB/TRF/88213,UPWA-RCPT-1187,2025/2026,FIRST,INV-2025-0451,transfer-2025-09-12.jpg
```
`channel` must be one of: `PAYSTACK`, `FLUTTERWAVE`, `BANK_TRANSFER`, `CASH`, `POS`.

### A11. Results — `results.csv`
```
admission_number,class_name,arm,session,term,subject_code,ca1,ca2,exam
UPWA/2024/018,Primary 4,A,2025/2026,FIRST,ENG,17.5,16.0,52.0
```

### A12. Attendance — `attendance.csv`
```
admission_number,class_name,date,status,note
UPWA/2024/018,Primary 4,2025-10-06,PRESENT,
UPWA/2024/018,Primary 4,2025-10-07,LATE,"Arrived 08:20"
```
`status` must be `PRESENT`, `ABSENT`, `LATE` or `EXCUSED`.

### A13. Medical and safeguarding — `medical.csv`
```
admission_number,alert_text,allergy,condition,medication,emergency_contact_name,emergency_contact_phone,treatment_consent,consent_given_on
UPWA/2024/018,"Asthmatic - inhaler held at sick bay",None,Asthma,"Salbutamol inhaler",Ngozi Obi,08031234567,YES,2022-09-05
```

### A14. Pickup authorisation — `pickup.csv`
```
admission_number,collector_name,relationship,phone,standing_or_oneoff,photo_filename,may_collect
UPWA/2024/018,Chinedu Obi,Uncle,08035551234,STANDING,collector-chinedu-obi.jpg,YES
```

### A15. Timetable — `timetable.csv`
```
division,class_name,arm,day,start_time,end_time,subject_code,teacher_staff_number,room
SECONDARY,JSS 1,A,MONDAY,08:00,08:40,MTH,UPWA/STF/007,JSS Block Rm 3
```

---

# Appendix B — Rules for sending this data

Send this list to the school with the request; it protects both sides.

1. **Use one channel.** A shared drive folder created by the school and shared with the developer by name, or an encrypted archive. No pupil lists in WhatsApp groups, no medical records by ordinary email attachment.
2. **Encrypt files containing children's names, medical notes or payment details.** A password-protected ZIP or Excel file, with the password sent by a **separate** channel (e.g. SMS or phone call).
3. **Never send** secret API keys, gateway secret keys, passwords or bank tokens by email. Those are entered directly into the platform by an authorised person.
4. **Do not send** copies of parents' or children's ID documents, court papers, or full medical files. Send the **fact** the portal needs (e.g. "allergic to peanuts", "father barred from collection"), not the documents behind it.
5. **Label every file** with `date_type_division`, e.g. `2025-12-27_pupils_primary.csv`. Unlabelled files cause duplicated imports.
6. **Keep a copy of what was sent** and the date, so corrections can be traced.
7. **Send corrections as corrections.** Once a file has been imported, a changed record must be listed separately (admission number + what changed + who authorised it), not by resending the whole file.
8. **One snapshot date.** Every file in a batch must reflect the same date. Mixed dates produce balances that do not add up.

---

# Appendix C — Cover note to send with this document

> Dear [Name],
>
> To make the school portal fully functional with the school's own records, we need the information set out in the attached checklist. It is organised by section, with a priority against each item.
>
> The **Priority 1** items are required before the portal can replace any manual process: the pupil register, the parent/guardian register with family links, the class and subject structure, the staff list with portal roles, the current term's fee structure and balances, the school's collection bank account, and the safeguarding set (medical alerts, consent and pickup authorisation).
>
> Three requests to keep this manageable:
>
> 1. Please name one person to compile and sign off the data, and one person authorised to approve its release.
> 2. Please send the files in the order given in Part 1 of the checklist — the portal cannot import a pupil into a class that has not been created yet.
> 3. Please send files encrypted, using the method in Appendix B. Medical information, custody restrictions and payment details should go to the safeguarding officer and bursar respectively, not through a general staff channel.
>
> Templates for each list are in Appendix A so the data can be exported from the school's existing records without retyping. If any item does not exist at the school, please mark it "not applicable" rather than leaving it blank — a blank is read as "not yet supplied".
>
> We will confirm receipt, report any records that fail validation, and ask before changing anything. No real school data will be loaded until the school has signed off the pupil register and the opening balances (section 25).
>
> [Your name] · [Date]

---

# Appendix D — Tracking sheet

Use this to track progress across the whole request.

| Section | Owner at school | Files expected | Received | Validated | Loaded | Notes |
|---|---|---|---|---|---|---|
| 1. School identity & branding | | | ☐ | ☐ | ☐ | |
| 2. Divisions, classes, arms, houses | | | ☐ | ☐ | ☐ | |
| 3. Sessions, terms, calendar | | | ☐ | ☐ | ☐ | |
| 4. Pupil register | | | ☐ | ☐ | ☐ | |
| 5. Parent/guardian register | | | ☐ | ☐ | ☐ | |
| 6. Family links & custody | | | ☐ | ☐ | ☐ | |
| 7. Staff register & roles | | | ☐ | ☐ | ☐ | |
| 8. Approval authority | | | ☐ | ☐ | ☐ | |
| 9. Subjects & timetable | | | ☐ | ☐ | ☐ | |
| 10. Assessment & grading rules | | | ☐ | ☐ | ☐ | |
| 11. Historical results & attendance | | | ☐ | ☐ | ☐ | |
| 12. Fees, invoices, balances | | | ☐ | ☐ | ☐ | |
| 13. Payment history | | | ☐ | ☐ | ☐ | |
| 14. Bank accounts & gateway | | | ☐ | ☐ | ☐ | |
| 15. Bank statements | | | ☐ | ☐ | ☐ | |
| 16. Expenses & payroll summary | | | ☐ | ☐ | ☐ | |
| 17. Donations & scholarships | | | ☐ | ☐ | ☐ | |
| 18. Admissions | | | ☐ | ☐ | ☐ | |
| 19. Safeguarding set | | | ☐ | ☐ | ☐ | |
| 20. Communication templates | | | ☐ | ☐ | ☐ | |
| 21. Website content & media | | | ☐ | ☐ | ☐ | |
| 22. Executive reporting | | | ☐ | ☐ | ☐ | |
| 23. Account ownership | | | ☐ | ☐ | ☐ | |
| 24. Privacy & legal sign-off | | | ☐ | ☐ | ☐ | |
| 25. Acceptance & sign-off | | | ☐ | ☐ | ☐ | |

---

*Prepared from the portal's admin areas: Registry/People, Academics, Admissions, Results, Finance (fee structure, invoices, payments, receipts, expenses, bank accounts, reconciliation), Pickup & Gate, Care & Medical, Consent, Communications and Executive reporting.*
