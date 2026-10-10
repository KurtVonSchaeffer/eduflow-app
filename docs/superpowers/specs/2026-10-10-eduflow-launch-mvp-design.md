# EduFlow Launch MVP — Design

**Date:** 2026-10-10
**Status:** Approved in brainstorming; awaiting written-spec review
**Branch:** `feat/launch-mvp` (based on PR #1, `devin/1779737691-fix-build-and-lint`)

## 1. Context and goals

EduFlow is a Next.js 16 + Supabase school platform with four portals (super-admin, admin, teacher, parent). The current repo is a UI scaffold: dashboards query Supabase tables that do not exist anywhere in the repo, navigation links point to missing pages, and several flows are unsafe (hardcoded temporary admin password, client-side `auth.signUp` for staff creation, unescaped link code interpolated into a PostgREST `.or()` filter).

**Goal:** Saint Jude's Academy goes live soon with real student and parent data. Security and data correctness take priority over feature breadth.

**Success criteria**

- An admin can manage students, classes, staff, and student link codes for their school.
- Staff join only via email invite; nobody handles another person's password.
- A parent can sign up with a link code, confirm their email, and see only their own children.
- A teacher can log an incident; a parent sees it only after an admin approves it, and only the admin-approved parent-facing wording.
- All of the above is enforced by Postgres row-level security (RLS), verified by automated tests per role.

### Decisions (from the user)

| Topic | Decision |
|---|---|
| Purpose | Real school launch, soon |
| Backend | No Supabase project exists; design schema from scratch as migrations in the repo |
| Launch scope | (A) Roster management, (B) Parent accounts, (C) Incidents & observations |
| Incident visibility | Parents see an incident only after admin approval |
| Staff onboarding | Admin invites by email; invitee sets own password |
| Architecture | Server-first: `@supabase/ssr`, server components for reads, server actions for writes, RLS as the enforcement layer |

### Assumptions (confirmed by the user)

1. Students do not log in; they are records, not auth users.
2. A student may have multiple guardians; a parent may have multiple children.
3. Each student has an admin-regenerable random link code (`SJA-XXX-XXX` format), verified server-side only.
4. Every row is scoped to a school (`school_id`), so a second school needs no schema change.
5. Hosting on Vercel; Supabase built-in email for development, custom SMTP before launch.
6. Build on top of PR #1.

### Out of scope

Fees/payments, attendance, grades, announcements, messaging, file uploads, rich multi-school onboarding, native mobile apps, notification emails beyond auth emails. (Parent email on incident approval is the natural follow-up.)

## 2. Data model

All tables live in Supabase Postgres, created by SQL migrations under `supabase/migrations/`. Timestamps are `timestamptz`. Primary keys are `uuid` (`gen_random_uuid()`) unless noted.

### Enums

- `user_role`: `super_admin`, `admin`, `teacher`, `parent`
- `profile_status`: `invited`, `active`, `deactivated`
- `student_status`: `active`, `withdrawn`
- `incident_type`: `behavioural`, `academic`, `health`, `positive`, `other`
- `incident_severity`: `low`, `medium`, `high`
- `incident_status`: `draft`, `submitted`, `approved`, `rejected`, `withdrawn`

### Tables

**`schools`**
`id`, `name` (not null), `slug` (unique, not null), `link_code_prefix` (not null, 2–5 uppercase letters, e.g. `SJA`), `created_at`.

**`profiles`** — one per auth user
`id` (PK, FK → `auth.users.id` on delete cascade), `school_id` (FK → `schools`, null only for `super_admin`), `role user_role` (not null), `full_name` (not null), `email` (not null), `status profile_status` (default `invited`), `created_at`.
Check: `role = 'super_admin'` ⇔ `school_id is null`.
Rows are created only by server code using the service role (staff invite, parent signup, super-admin script).

**`classes`**
`id`, `school_id` (not null), `name` (not null), `academic_year` (text, e.g. `2026-2027`), `homeroom_teacher_id` (FK → `profiles`, nullable), `created_at`.
Unique: `(school_id, name, academic_year)`.

**`class_teachers`**
`class_id` (FK → `classes` on delete cascade), `teacher_id` (FK → `profiles`). PK `(class_id, teacher_id)`. Determines which students a teacher can see.

**`students`**
`id`, `school_id` (not null), `first_name`, `last_name` (not null), `date_of_birth` (date, nullable), `admission_number` (not null), `class_id` (FK → `classes` on delete set null), `status student_status` (default `active`), `created_at`.
Unique: `(school_id, admission_number)`. Students are never deleted; withdrawal preserves history.

**`student_link_codes`**
`id`, `student_id` (FK → `students`), `code_hash` (text, not null — SHA-256 of the normalized code with a server-side pepper), `code_last4` (text), `created_by` (FK → `profiles`), `created_at`, `revoked_at` (nullable).
At most one non-revoked code per student (partial unique index on `student_id where revoked_at is null`). Generating a new code revokes the previous one. A code is reusable by multiple guardians until revoked.

**`guardianships`**
`parent_id` (FK → `profiles`), `student_id` (FK → `students`), `relationship` (text, nullable), `created_at`. PK `(parent_id, student_id)`.

**`incidents`**
`id`, `school_id` (not null), `student_id` (not null), `reported_by` (FK → `profiles`, not null), `type incident_type`, `severity incident_severity`, `title` (not null), `description` (internal, not null), `occurred_at` (not null), `status incident_status` (default `draft`), `parent_summary` (text, nullable — required when approving), `reviewed_by` (nullable), `reviewed_at` (nullable), `review_note` (internal, nullable), `created_at`, `updated_at`.

**`link_code_attempts`** — rate limiting
`id` (bigserial), `ip_hash` (text), `attempted_at`, `succeeded` (bool).

**`audit_log`** — append-only
`id` (bigserial), `school_id` (nullable), `actor_id` (nullable), `action` (text), `entity` (text), `entity_id` (uuid), `details` (jsonb), `created_at`.
Written by triggers/functions on: link code generate/revoke, guardianship create/delete, incident status changes, profile role/status changes, student withdrawal. No update or delete is permitted for any role.

### Seed data

`supabase/seed.sql` (local development only): Saint Jude's Academy (`SJA`), one super-admin, one admin, two teachers, three classes, ~20 students, two parents with guardianships, incidents in every status. Never run against production.

## 3. Authorization (RLS)

RLS is enabled on every table; default deny.

### Helper functions

`security definer`, `stable`, with `search_path` pinned to `public`:

- `auth_role() returns user_role` — role of `auth.uid()`; null if no active profile.
- `auth_school() returns uuid` — school of `auth.uid()`.
- `teaches_student(student_id uuid) returns boolean` — student's class has the caller in `class_teachers` (or as homeroom teacher).
- `guards_student(student_id uuid) returns boolean` — a `guardianships` row exists for caller + student.

Profiles with status other than `active` get null from `auth_role()` and therefore no access.

### Policy matrix

| Table | super_admin | admin (own school) | teacher (own school) | parent |
|---|---|---|---|---|
| `schools` | all | select own | select own | select own |
| `profiles` | all | select school; update `full_name`, `status` of non-super-admin profiles in school | select self + school staff (name/role) | select/update own `full_name` |
| `students` | select | select, insert, update (no delete) | select where `teaches_student` | select where `guards_student` |
| `classes` | select | all within school | select own classes | select class of guarded students |
| `class_teachers` | select | all within school | select own | none |
| `student_link_codes` | none | none directly (via functions only) | none | none |
| `guardianships` | select | select, delete within school | select for taught students | select own |
| `incidents` | select | select non-draft in school; update via review function | insert (own school, taught student); select own + taught students' non-draft; update own while `draft`/`rejected` | **none** (uses view) |
| `link_code_attempts` | none | none | none | none |
| `audit_log` | select | select own school | none | none |

### Parent incident view

`parent_incidents` is a view (`security_barrier`, owned by a privileged role, with `security_invoker = false`) exposing only `id`, `student_id`, `type`, `occurred_at`, `title`, `parent_summary`, `reviewed_at` for rows where `status = 'approved'` and `guards_student(student_id)`. Parents are granted `select` on the view only; `description` and `review_note` are unreachable.

### Integrity triggers

- **Incident state machine** (`before update` on `incidents`):
  - teacher (reporter): `draft → submitted`, `rejected → draft`; content edits only in `draft`/`rejected`.
  - admin: `submitted → approved` (requires non-empty `parent_summary`), `submitted → rejected` (requires `review_note`), `approved → withdrawn`.
  - `reviewed_by`/`reviewed_at` set from `auth.uid()`/`now()` by the trigger; client-supplied values ignored.
  - `school_id`, `student_id`, `reported_by` immutable after insert.
  - Every status change writes `audit_log`.
- **Profile protection**: `role` and `school_id` cannot change unless the session is the service role.
- **School consistency**: inserts/updates must keep `school_id` consistent across related rows (student ↔ class, incident ↔ student, class_teachers ↔ class/teacher).

### Database functions

- `generate_link_code(student_id uuid) returns text` — admin of the student's school only; revokes existing code, generates `PREFIX-XXX-XXX` from an unambiguous alphabet (no `0/O/1/I`), stores hash + last4, logs audit, returns plaintext once.
- `revoke_link_code(student_id uuid)` — admin only.
- `redeem_link_code(code text, parent_id uuid, ip_hash text) returns uuid` — **service role only** (granted to `service_role`, revoked from `anon`/`authenticated`). Rate limit: ≤5 failed attempts per `ip_hash` per 15 minutes, ≤20 per hour. On match, inserts guardianship (idempotent) and returns `student_id`; otherwise records the failed attempt and returns `NULL` (not an exception, so the attempt row persists for rate limiting). The caller shows the generic error.

### Tests

pgTAP tests in `supabase/tests/` run via `supabase test db`. Each role is exercised against each table and each incident transition, including negative cases: cross-school access, parent reading `incidents` directly, teacher approving, parent seeing non-approved rows, role escalation via profile update, link-code table access.

## 4. Authentication flows

### Supabase clients

- `src/lib/supabase/server.ts` — `createServerClient` with Next cookies; used in server components and server actions.
- `src/lib/supabase/browser.ts` — `createBrowserClient`; used sparingly in client components.
- `src/lib/supabase/admin.ts` — service-role client; starts with `import 'server-only'`.
- `src/lib/env.ts` — validates `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `LINK_CODE_PEPPER`, `NEXT_PUBLIC_SITE_URL` with Zod and fails fast with a clear message.

### Request guard

Next.js 16 request interception file (expected `src/proxy.ts`; **verify the current convention in `node_modules/next/dist/docs/` before implementing**): refreshes the session, redirects unauthenticated requests on portal routes to `/auth/login?next=…`, and redirects authenticated users away from portals they don't belong to. Each portal `layout.tsx` additionally calls `requireRole(role)` server-side. RLS remains the real enforcement.

### Sign-in

Email + password via server action. On success, look up the profile and redirect by role. Profiles that are `invited`/`deactivated`, or school-less non-super-admins, get an explanatory error. Forgot password → Supabase reset email → `/auth/reset`.

### Staff invite

1. Admin submits name, email, role (`teacher` or `admin`); super-admin may also choose school.
2. Server action: `requireRole`, Zod-validate, then `admin.auth.admin.inviteUserByEmail(email, { redirectTo: SITE_URL + '/auth/callback?next=/auth/set-password' })`, then insert `profiles` row (`status = invited`). If profile insert fails, delete the auth user.
3. `/auth/callback` exchanges the code for a session; `/auth/set-password` sets the password and flips status to `active` (via a service-role server action that checks the caller's own id).
4. Admin can resend (re-invite) or cancel (delete auth user while still `invited`).

**Bootstrap:** `npm run create-super-admin -- --email … --name …` (a Node script using the service role) creates the first super-admin. No HTTP route can create a super-admin.

### Parent signup

1. `/auth/signup` form posts to a server action: name, email, password, link code.
2. Server hashes the requesting IP (with pepper) and calls `verify_link_code(code, ip_hash)` — a service-role-only function sharing the rate limiter (it records the attempt) — which returns the student's `school_id`, or `NULL` for an invalid, revoked or rate-limited code. Only if valid: create the auth user with `auth.signUp` on the server client (with `emailRedirectTo` → `/auth/callback`), which sends the confirmation email; insert `profiles` (`parent`, that school, `active`) with the admin client, then call `redeem_link_code`. Any failure after user creation deletes the auth user (compensating cleanup).
3. Errors are generic ("Invalid or expired link code") so the form cannot enumerate codes or emails.
4. Supabase sends the confirmation email; parent signs in after confirming.

**Add child:** parent portal form → server action → `redeem_link_code` for the signed-in parent.

### Email

Supabase built-in email for local/dev. **Launch checklist:** configure custom SMTP (e.g. Resend or Postmark) with the school's sending domain, customise invite/confirm/reset templates, set Site URL and redirect allow-list in Supabase Auth settings.

## 5. Application structure

```
src/
  proxy.ts                      # request guard (name per Next 16 docs)
  lib/
    env.ts
    auth.ts                     # getSession, getProfile, requireRole
    action-result.ts            # { ok, error?, fieldErrors? } helpers
    supabase/{server,browser,admin}.ts
    database.types.ts           # generated by `supabase gen types`
  features/
    roster/      { queries.ts, actions.ts, schemas.ts, components/ }
    classes/     { … }
    staff/       { … }
    link-codes/  { … }
    guardians/   { … }
    incidents/   { … }
    schools/     { … }
  app/
    auth/{login,signup,callback,set-password,reset}/
    (portals)/admin/{dashboard,students,students/[id],classes,classes/[id],staff,incidents,incidents/[id],audit}/
    (portals)/teacher/{dashboard,classes,classes/[id],students/[id],incidents,incidents/new,incidents/[id]}/
    (portals)/parent/{dashboard,children/[id],add-child}/
    (portals)/super-admin/{dashboard,schools/[id]}/
supabase/
  config.toml
  migrations/
  seed.sql
  tests/
scripts/create-super-admin.ts
```

`src/services/portalService.ts`, `src/hooks/useAuth.ts`, and `src/hooks/useUser.ts` are removed once their callers are migrated. Existing UI primitives (`Button`, `Card`, `Input`), layout components, and design tokens are kept; nav items are updated to real routes.

### Pages

| Portal | Pages |
|---|---|
| Auth | login, signup (parent), callback, set-password, reset |
| Admin | Dashboard (counts; incidents awaiting review) · Students (list/search, create/edit, withdraw, generate/revoke code with one-time display, guardians + unlink) · Classes (create/edit, assign teachers/students) · Staff (invite, resend/cancel, deactivate) · Incidents (review queue; approve with editable parent summary; reject with note; withdraw approved; history) · Audit log |
| Teacher | Dashboard (my classes, recent incidents, rejected needing changes) · My classes → students → student detail (incl. their incidents) · Incidents (new, drafts, submitted, rejected → edit & resubmit) |
| Parent | Dashboard (children, recent approved updates) · Child detail (class, homeroom teacher, approved incidents) · Add child |
| Super-admin | Schools (list, create) · School detail (invite admin) |

### Error handling

- Server actions return `ActionResult`; forms render inline field and form errors. Postgres/Supabase errors are mapped to user-safe messages; details are logged server-side only.
- `error.tsx` and `not-found.tsx` per portal; explicit empty states on every list.
- Missing/invalid env vars fail at startup via `env.ts`.

## 6. Testing and CI

- **Database:** pgTAP via `supabase test db` (requires Docker for local Supabase) — RLS matrix, incident state machine, link-code functions, rate limiting, audit writes.
- **Unit:** Vitest — Zod schemas, link-code formatting/normalization, `ActionResult` mapping, role → route mapping.
- **End-to-end:** Playwright against local Supabase + `next dev` — (1) admin invites teacher (invite email captured via local Inbucket/Mailpit), (2) teacher logs and submits incident, (3) admin approves with edited summary, (4) parent signs up with link code and sees only the parent summary, (5) a different parent cannot see it, (6) unauthenticated and wrong-role route access redirects.
- **CI:** GitHub Actions on pull requests — install, lint, `tsc --noEmit`, Vitest, start Supabase, pgTAP, Playwright.
- Implementation follows TDD, RLS and state-machine tests first.

## 7. Launch checklist (non-code)

- Create production Supabase project (region near the school); apply migrations; **do not** run seed.
- Set Vercel env vars; generate a strong `LINK_CODE_PEPPER`; keep `SUPABASE_SERVICE_ROLE_KEY` server-only.
- Custom SMTP + email templates; Auth Site URL and redirect allow-list.
- Run `create-super-admin`; create Saint Jude's school record; invite the school admin.
- Enable Supabase point-in-time recovery / backups.
- Review data-protection obligations for student records with the school (retention, consent, access requests).
