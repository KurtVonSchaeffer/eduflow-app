# EduFlow features — design (Nov 2026)

Four features the user chose on 2026-10-31, built on top of the UI redesign (`ui/6-cleanup`). The user asked for the app to be completed without further check-ins, so the open decisions below were made by Claude with the stated defaults; each is marked **Decision**.

## Ground rules (all features)

- **Multi-school SaaS.** Nothing is hard-coded to Saint Jude's. Anything a school might want different is per-school data with seeded defaults.
- **RLS everywhere.** New tables get row-level security scoped by `school_id` using the existing helpers (`is_school_admin`, `teaches_class`, `teaches_student`, guardianship checks). pgTAP tests in `supabase/tests/database/` for every policy.
- **Next.js 16.** Read `node_modules/next/dist/docs/` before writing code (`searchParams`/`params` are Promises; server actions; `useActionState`; `after()` from `next/server`).
- **UI kit only.** `src/components/ui/*` (Button, Field/Input/Select/Textarea/Checkbox, Card, GradientCard, DataTable, Chip, EmptyState, PageHeader, FilterTabs, Dialog, toast). Lucide icons. Tokens from `globals.css`. Tap targets ≥ 44px. No new design language.
- **Copy is plain South African English**, no jargon, no exclamation marks.
- **Tests.** Unit (Vitest) for pure logic, pgTAP for policies/functions, Playwright e2e for each user-visible flow. Local Supabase cannot run on this machine; pgTAP and e2e run in GitHub CI. Keep `npm run lint && npm run typecheck && npm test` green locally.
- **Types.** `src/lib/database.types.ts` is generated; with no local DB, hand-edit it to match the migration exactly (same shape the generator emits).
- **Migrations** use the prefixes below so parallel branches don't collide:
  - CSV import `20261101000100_*`
  - Email alerts `20261101000200_*`
  - Announcements `20261101000300_*`
  - Grade views `20261101000400_*`

## 1. Bulk learner CSV import (admin)

User decisions: our own template; upload → preview → confirm; all-or-nothing; existing learners (matched by admission number) are updated; classes gain a `grade`.

- **Schema.** `classes.grade smallint null check (grade between 0 and 12)` (0 = Grade R). Shown on class forms/lists as "Grade R" / "Grade 4".
- **Template.** `GET /admin/students/import/template` returns `eduflow-learners-template.csv` with header `admission_number,first_name,last_name,date_of_birth,class_name,grade` and two example rows using obviously fictional names.
- **Flow** at `/admin/students/import` (linked from the students page header):
  1. Upload (`.csv`, ≤ 1 MB, ≤ 2,000 rows). Parse server-side with an in-house RFC 4180 parser (quotes, escaped quotes, CRLF, BOM) — unit tested.
  2. Validate every row with the existing roster Zod limits (names ≤ 80, admission ≤ 30, date `YYYY-MM-DD` optional, grade `R`/`0`–`12` optional). Duplicate admission numbers inside the file are errors.
  3. Preview: counts (new / updated / unchanged / errors) and a DataTable of rows with an action Chip. **Decision:** a `class_name` that doesn't exist creates that class (with the row's grade) and is shown as "New class" in the preview.
  4. If any row has an error, Confirm is disabled and errors are listed with row numbers.
  5. Confirm calls one Postgres function `import_students(payload jsonb)` (security definer, checks `is_school_admin`, runs in one transaction) — all or nothing. Writes one audit log entry `students.imported` with counts.
- The preview is held between steps by re-submitting the parsed rows (signed or simply re-validated server-side on confirm — never trust the client copy).
- Withdrawn learners matched by admission number are updated but stay withdrawn (**Decision:** import never re-activates).

## 2. Parent email alerts

- **Trigger.** When an administrator approves an incident, each linked parent of that learner gets an email.
- **Content (Decision, POPIA):** no incident details in the email. Subject `New update about {first name}`; body: "{School} has shared a new update about {first name}. Sign in to EduFlow to read it." + button link to `/parent/children/{id}`. Plain-text alternative. Footer: how to turn alerts off.
- **Settings.**
  - Per school: `schools.parent_email_alerts boolean not null default true`, toggled on a new `/admin/settings` page (the first admin settings page; add it to admin nav).
  - Per parent: `profiles.email_alerts boolean not null default true`, toggled on a new `/parent/settings` page (add to parent nav).
  - Send only if both are on and the parent account is active with a confirmed email.
- **Delivery.** `src/lib/mailer.ts` using nodemailer over SMTP from `SMTP_URL` (and `MAIL_FROM`). If `SMTP_URL` is unset, log and skip (dev). CI: enable Mailpit SMTP (`supabase/config.toml` `[local_smtp] smtp_port = 54325`) and set `SMTP_URL=smtp://localhost:54325` in the workflow's `.env.local`, so e2e can assert via the Mailpit API helpers already in `tests/e2e/helpers.ts`.
- **Reliability.** Send after the approval commits, using `after()`. Table `incident_notifications(incident_id, guardian_id, status, error, sent_at)` with a unique (incident_id, guardian_id) so re-approval never double-sends; admins can read their school's rows (shown as "Parents emailed: 2" on the approved incident).
- Document the new env vars in `.env.example` and the go-live notes.

## 3. School announcements

- **Who.** Administrators create; teachers and parents read. **Decision:** teachers don't create in v1.
- **Audience.** Whole school, one grade (uses `classes.grade` from feature 1), or one class.
- **Model.** `announcements(id, school_id, title ≤ 120, body ≤ 2,000 plain text, audience 'school'|'grade'|'class', grade, class_id, pinned, created_by, created_at, updated_at)`. RLS: admins of the school manage; teachers read school-wide plus their classes' grades and classes; parents read school-wide plus grades/classes of their linked children.
- **Admin UI.** `/admin/announcements` list + create/edit/delete (ConfirmDialog for delete) — add to admin nav. Optional checkbox "Also email parents" — reuses feature 2's mailer and respects both opt-outs; email contains the title and "Sign in to read it" link only.
- **Reading.** Parent dashboard and teacher dashboard show the latest 3 (pinned first) above existing content; `/parent/announcements` and `/teacher/announcements` list all, newest first; line breaks preserved, text escaped.

## 4. Grade-specific teacher views

All per-school configurable with seeded defaults (on school creation and for existing schools in the migration).

- **Phases.** `school_phases(id, school_id, name, min_grade, max_grade, parent_wording_guidance text)`. Defaults: Foundation Phase R–3, Intermediate Phase 4–6, Senior Phase 7–9, FET Phase 10–12. A learner's phase comes from their class's grade.
- **Observation types per phase.** `observation_types(id, school_id, phase_id null = all phases, label ≤ 40, category incident_type, position, active)`. Incidents gain `observation_type_id uuid null` (keep the existing `type` enum as the category so nothing else breaks). The teacher incident form shows only active types for the selected learner's phase (falls back to the five categories when a school has none). Defaults include e.g. Foundation: "Sharing and kindness", "Listening in class", "Toileting accident" (health); Senior/FET: "Late for class", "Homework not submitted", "Leadership".
- **Settings.** `/admin/settings` (shared with feature 2) gains Phases and Observation types sections: edit phase names/ranges/wording guidance; add, rename, reorder, deactivate types.
- **Grade heads.** `grade_heads(school_id, profile_id, grade)` managed by admins on the staff page. A grade head (a teacher) can **read** all classes, learners and incidents in that grade (extend the RLS helpers with a `heads_grade(grade)` check; read-only — writing stays with the class teacher). Teacher nav gains "My grade" → `/teacher/grade` dashboard: classes in the grade with learner counts and incidents awaiting review / approved this week.
- **Age-appropriate parent wording.** The admin review panel shows the learner's phase `parent_wording_guidance` above the parent summary box (defaults: Foundation "Use short, simple sentences. Focus on what happened and what we'll practise together."; FET "Be direct and specific; the learner may read this too."). The summary box is never pre-filled (existing test).

## Build order and branches

Wave 1 (parallel): `feat/csv-import`, `feat/email-alerts` — both from `ui/6-cleanup`.
Wave 2 (parallel): `feat/announcements`, `feat/grade-views` — from a branch with wave 1 merged (they need `classes.grade`, the mailer and `/admin/settings`).
Then: website copy pass (truthful to shipped features).
