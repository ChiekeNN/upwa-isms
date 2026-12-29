# Portal access — parents, staff and the demonstration

How every audience reaches the portal after the August 2026 access changes.

## One sign-in for everyone

| Who | Where | What they see |
|---|---|---|
| Parents & guardians | `/login` | Their own children only: report cards, fees, attendance |
| Pupils (where enabled) | `/login` | Their own published record |
| Staff | `/login` | The school workspace allowed by their role |
| Public visitor | `/portal/demo` | Fictional sample data, no sign-in, never real records |

`/login` is the single front door. **The role attached to the account decides what
appears after sign-in** — there is no separate parent URL to remember.

- After sign-in, everyone lands on `/portal`.
- `/portal` reads the account's roles on the server: a family account gets the
  family shell, staff get the workspace, an unassigned account is told its role is
  pending.
- `/portal/live` and `/portal/live/login` are permanent redirects kept for old
  links.
- The public website's "Portal sign in" button, the footer link and the homepage
  all point at `/login`. "View the portal demo" buttons point at `/portal/demo`.

### Why the demo moved

The demonstration used to sit on `/portal`, which meant a parent clicking
"Family & staff sign in" landed in a super-admin demo with a household selector.
It now lives at its own path so no family can mistake sample pupils for their own.

## Inviting a parent (school staff)

1. Sign in with a staff account that holds `registry.manage` (Head Teacher,
   Principal, Admissions Officer, Bursar, Executive Board, President).
2. Open **Portal → Family accounts** (`/portal/family-accounts`), or the
   **Family accounts** button in the portal header.
3. Choose the division, find the guardian, press **Send invitation**.
4. The invitation goes to the **email already on the guardian record** — never to
   an address typed by the family, and never to an admission number.
5. Accepting the invitation lets the parent set their own password. The action
   also links `guardians.user_id` to the new auth user and grants
   `PARENT_GUARDIAN`, so the parent sees only their linked children.

Guardrails:

- Guardians with no email on file cannot be invited; the screen says so.
- A guardian who already has a sign-in is not re-invited — send a password reset.
- A family account opening `/portal/family-accounts` is told the page is for staff.
- Parents are never created by self-signup.

Requires `SUPABASE_SERVICE_ROLE_KEY` on the server. Without it the endpoint
refuses with a clear message rather than falling back to weaker rules.

## Loading families (order matters)

A parent sees a child only when **two** links exist: the adult is linked to the
pupil, and the adult has a sign-in. The pupil importer alone is not enough.

1. **Classes and subjects first** — a pupil cannot be imported into a class that
   does not exist.
2. **Pupils** (`STUDENTS` import) — `admission_number, first_name, last_name, class_name`.
3. **Guardians** (`GUARDIANS` import) — `full_name, phone`; optional `email`.
   An adult whose phone is already on file is reused, never duplicated, so
   re-running the file is safe. Phone numbers are compared in one canonical form
   (`0803…` = `+234803…`).
4. **Links** (`FAMILY_LINKS` import) — `admission_number, guardian_phone,
   relationship`; optional `is_primary_payer`, `can_authorize_pickup` (YES/NO).
   Guardians must be committed before links, because a link needs a real adult.
5. **Invite** the parent from `/portal/family-accounts` using the email on file.

Every import previews first: nothing is written until the preview is clean, and
no existing pupil, staff, guardian or link is ever overwritten.

## Before the real data goes in

The importer has its own **Import data** tab in the portal module bar (it used to
sit underneath the pupils registry, where guardians and family links were not
looked for). It needs `registry.manage` and one selected division: every file is
written into a single division, so *All UPWA Schools* shows a prompt instead of
the panel.

The import tab opens with a **Before the real data goes in** checklist
(`GET /api/portal/import/readiness?division=…`). It reads counts, never records,
so it cannot show anything the person could not already open. Each line is
**ready**, **worth fixing** or **blocks the upload**, and says what to do.

It answers the questions that otherwise surface as a failed upload:

| Line | Blocks? | What it means |
|---|---|---|
| Database | yes | The project is paused or the migrations were never applied — nothing else on the panel is trustworthy |
| Guardian and family-link import | yes | `20261228120000_family_import.sql` has not been applied, so only pupils and staff can be loaded |
| Current academic period | yes | Pupil import refuses to place a pupil in a division with no current session and term |
| Classes | yes | `class_name` in the pupil file must match a class that already exists |
| Pupils / Staff | no | How many are on file for this division |
| Family links | no | Pupils with no guardian, or no links at all — those families cannot see anything |
| Email addresses for parents | no | Invitations go to the email on file; a guardian without one cannot sign in |
| Invitations | yes | `SUPABASE_SERVICE_ROLE_KEY` is missing, so no invitation can be sent |
| Parent sign-in | no | How many guardians still need inviting |

Run it before the upload, not after. A line marked *blocks the upload* must be
cleared first; an *worth fixing* line will let the file in but will strand the
families it names.

One related trap: `students.admission_number` and `staff_profiles.staff_number`
are **UNIQUE across the whole school**, not per division. The duplicate check in
the importer is school-wide for that reason — filtering it by division let a
number already used in the other division pass the preview and then fail the
entire commit.

## What a parent can download

| Document | How | Notes |
|---|---|---|
| Report card | **Download PDF** on each issued report | Built from the frozen published snapshot |
| Invoice | **Invoice** button on each fee row | Billed / confirmed paid / outstanding |
| Statement of account | **Statement PDF** | Every invoice for the child |

PDFs are generated in the browser with jsPDF from data the guardian was already
authorised to read. The PDF is a rendering of that authorised response, not a new
data path. Fees are shown in NGN, and only bursary-confirmed payments reduce a
balance.

A parent sees nothing until the school publishes and issues a report card — the
approval chain (teacher → examinations officer → principal) still governs what is
downloadable.

## Requirements before real families use this

1. `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
   `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_APP_URL` set in the deployment.
2. Guardian records carry an email address the parent actually reads.
3. Guardians are linked to their children in `student_guardians`.
4. Scores published and report versions issued by an authorised officer.
5. Demo data removed from any environment that holds real pupils.

## Screens added

| Route | Purpose |
|---|---|
| `/login` | The single sign-in screen |
| `/portal` | Role-aware front door (family shell or staff workspace) |
| `/portal/family-accounts` | Staff-only invitation queue |
| `/portal/demo` | The public demonstration |
| `/api/portal/family-accounts` | `GET` guardian list, `POST` invitation |
