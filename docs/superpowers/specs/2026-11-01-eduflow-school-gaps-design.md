# EduFlow school gaps — design (Nov 2026)

The user asked "does the app do all an admin and teacher would need?", saw seven gaps and said "build all in phases". As before, open decisions are made by Claude with stated defaults, each marked **Decision**. The ground rules in `2026-11-01-eduflow-features-design.md` apply unchanged (multi-school, RLS + pgTAP for everything, UI kit only, plain South African English, Next 16 docs first, hand-edited `database.types.ts`, e2e/pgTAP run only in CI, `npm run lint && npm run typecheck && npx vitest run` green locally).

## Phases and migration prefixes

| Phase | Feature | Branch | Migration prefix |
| --- | --- | --- | --- |
| 1 | Staff notifications | `feat/staff-notifications` | `20261102000100_*` |
| 1 | Incident filters and export | `feat/incident-filters` | `20261102000200_*` |
| 2 | Learner contacts and medical notes | `feat/learner-care` | `20261102000300_*` |
| 2 | Read receipts | `feat/read-receipts` | `20261102000400_*` |
| 3 | Year-end rollover | `feat/rollover` | `20261102000500_*` |
| 3 | Attachments | `feat/attachments` | `20261102000600_*` |
| 4 | Attendance | `feat/attendance` | `20261102000700_*` |

Each phase branches from `feat/integration` after the previous phase is merged and CI is green.

## 1. Staff notifications

- **Admin email on submit.** When a teacher submits an incident (status → `submitted`, including resubmits after changes were requested), every active admin of the school with a confirmed email and alerts on gets: subject `Update to review: {learner first name}`; body "{Teacher name} submitted an update about {learner first name}. Sign in to review it." + button to `/admin/incidents/{id}`. **Decision:** no title or description in the email (same POPIA stance as parent alerts).
- **Teacher email on review.** When an admin requests changes, the reporting teacher gets `Changes requested: {learner first name}` with a link to `/teacher/incidents/{id}` and "Sign in to see the note." When an admin approves, the teacher gets `Shared with parents: {learner first name}`. **Decision:** both sent; one opt-out covers all staff emails.
- **Opt-out.** Reuse `profiles.email_alerts` (already the parent opt-out). New `/teacher/settings` page (same form as `/parent/settings`, staff wording) reached from a settings icon button in the teacher shell header (the bottom nav is full). Admins get a personal "Email me about updates to review" toggle on `/admin/settings` above the school-wide section.
- **Delivery.** `after()` from the server action, reusing `src/lib/mailer.ts`. Log every send in `staff_notifications(id, school_id, incident_id, recipient_id, kind 'submitted'|'changes_requested'|'approved', status, error, created_at)`; admins read their school's rows. No unique constraint (each event notifies once; a resubmit is a new event).
- **In-app.** Admin nav "Incidents" shows the existing `badge` dot when anything is awaiting review (count from the dashboard query). Teacher nav "Incidents" shows the dot when they have entries with changes requested.

## 2. Incident filters and CSV export

- **Filters** on `/admin/incidents` and `/teacher/incidents` via `searchParams` (Promises): status (existing views), learner name or admission number (`q`), class, grade, type, from/to date (occurred_at, SAST days). Teacher filters only ever cover their own entries/classes (RLS plus explicit scoping). Filters survive in the URL; a "Clear filters" link; the result count is shown.
- **Pagination**: 50 per page, `page` param, previous/next links.
- **Export (admin only)**: `GET /admin/incidents/export` with the same params returns `eduflow-incidents-{YYYY-MM-DD}.csv`: occurred at, learner, admission number, class, grade, category, observation type, severity, status, title, teacher's description, parent summary (approved only), reporter, reviewer, reviewed at. **Decision:** the teacher's description is included because admins already see it; the export is admin-only. Neutralise spreadsheet formulas (prefix `'` to cells starting with `=`, `+`, `-`, `@`, tab or CR). UTF-8 with BOM, CRLF. Cap 10,000 rows with a clear message to narrow filters. Writes one audit entry `incidents.exported` with the filters and row count (migration adds an `audit_incident_export(filters jsonb, rows int)` security-definer function callable by admins).

## 3. Learner contacts and medical notes

- **Model.** `student_contacts(id, school_id, student_id, name ≤ 80, relationship ≤ 40, phone ≤ 30, alt_phone, email, is_emergency bool, priority smallint, notes ≤ 300)`; `student_medical(student_id pk, school_id, allergies ≤ 500, conditions ≤ 500, medication ≤ 500, doctor_name ≤ 80, doctor_phone ≤ 30, notes ≤ 1000, updated_by, updated_at)`. Max 6 contacts per learner.
- **Access (Decision):** admins read/write; the learner's teachers and grade heads read; parents linked to the learner read **and** write (families own this information; every change is audited with who made it); super admins have no policy (health data is special personal information under POPIA). Withdrawn learners: admins only.
- **UI.** Admin learner page: "Contacts and medical" card with edit forms. Teacher learner page: read-only card; allergies and conditions shown first in a rose callout when present. Parent child page: "Contact and medical details" section with edit forms and a note that the school can see it.
- **Privacy page** gains a sentence on health information (school is responsible party; visible to the school's staff who work with the learner and to the learner's parents).

## 4. Read receipts

- **Model.** `incident_reads(incident_id, parent_id, read_at, primary key both)` and `announcement_reads(announcement_id, profile_id, read_at, primary key both)`. Insert-only for the reader themselves (on conflict do nothing — first read wins); admins of the school read them; parents/teachers read only their own.
- **Recording (Decision):** an approved incident counts as read when its parent views the child's updates page with that update on it; an announcement counts as read when shown on the announcements page or the dashboard list (full text is visible there). Recorded server-side in the page render (not a client beacon).
- **Display.** Admin incident detail: "Read by 1 of 2 parents" with names and times. Admin announcements list: "Seen by N parents". Parent side: unread updates get a "New" chip; the dashboard child card says "2 new updates".

## 5. Year-end rollover

- **Model.** `classes.archived_at timestamptz null`. Class lists, pickers, grades overview and dashboards hide archived classes by default; admin classes page has an "Archived" filter. History (incidents, attendance) keeps pointing at the old class.
- **Wizard** at `/admin/rollover` (linked from the classes page): pick the new academic year (default next one after the latest); for every active class choose "Move to …" (a suggested new class: grade + 1, name with the grade number replaced, e.g. "Grade 5A" → "Grade 6A", editable) or "Leaving school" (learners withdrawn, link codes cancelled by the existing trigger). Grade 12 defaults to leaving. Preview counts; confirm calls `rollover_year(payload jsonb)` — security definer, `is admin`, one transaction, all or nothing: creates the new classes, moves active learners, archives the old classes, writes audit `classes.rolled_over`.
- **Decision:** teachers are not carried over (assignments change yearly); the new classes start without teachers and the dashboard shows a reminder.

## 6. Attachments

- **Storage.** Private Supabase Storage bucket `attachments` (created in the migration, `public = false`). Object path `{school_id}/{incident|announcement}/{parent id}/{uuid}-{safe file name}`.
- **Metadata.** `attachments(id, school_id, incident_id null, announcement_id null, path, file_name, size_bytes, mime_type, shared_with_parents bool default false, uploaded_by, created_at)`, exactly one parent id set.
- **Rules.** JPEG, PNG, WebP or PDF; ≤ 5 MB each; ≤ 5 per item. Validated server-side by magic bytes, not the file extension.
- **Access.** Incident attachments: staff who can read the incident (reporter, the class's teachers, grade heads, admins); parents only when an admin ticks "Share with parents" on that file and the incident is approved. Announcement attachments: whoever can read the announcement. Storage `objects` policies mirror the table, and downloads go through short-lived signed URLs created server-side after a table check.
- **UI.** Teacher incident form and admin announcement form get an upload field with a list (remove before submit/approve). Admin review panel lists files with a "Share with parents" checkbox each. Parents see shared files under the update; announcements show their files.

## 7. Attendance

- **Model.** `attendance(id, school_id, class_id, student_id, date, status 'present'|'absent'|'late'|'excused', note ≤ 200, recorded_by, recorded_at, unique (student_id, date))`.
- **Teacher register** at `/teacher/classes/[id]/register?date=` (default today in South Africa; weekends allowed but not suggested): every active learner listed, all "Present" until changed, one tap cycles status, optional note; Save writes the whole register in one call (`save_register(class_id, date, rows jsonb)`), editable the same day by the teacher and any day by admins. Teacher dashboard shows "Register not taken" for today's classes.
- **Admin** `/admin/attendance`: today's classes with taken/missing registers and absent counts; per-learner history on the learner page; CSV export by date range (formula-safe, audited like incidents).
- **Parents** see their child's absences and late arrivals this term on the child page. **Decision:** optional parent email on absence, controlled by a new school setting `parent_absence_alerts boolean default false` plus the existing parent opt-out; the email says only "{first name} was marked absent today. Sign in for details."
- **Decision:** no school calendar/holidays in v1.
