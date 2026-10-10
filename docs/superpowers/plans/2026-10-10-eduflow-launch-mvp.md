# EduFlow Launch MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the EduFlow scaffold into a launchable app for Saint Jude's Academy covering roster management, parent accounts via link codes, and admin-approved incidents, with all authorization enforced by Postgres RLS.

**Architecture:** Supabase (Postgres + Auth) defined entirely by SQL migrations in `supabase/`. Next.js 16 App Router, server-first: server components read via `@supabase/ssr`, server actions write, `src/proxy.ts` does optimistic route gating, portal layouts call `requireRole`, and RLS + triggers are the real enforcement. Service-role operations (invites, parent signup, link-code redemption) run only in server-only modules.

**Tech Stack:** Next.js 16.2.3, React 19.2.4, TypeScript 5, Tailwind 4, Supabase CLI 2.119 (local Docker stack), `@supabase/supabase-js` 2, `@supabase/ssr`, Zod 4, Vitest, Playwright, pgTAP.

**Spec:** `docs/superpowers/specs/2026-10-10-eduflow-launch-mvp-design.md` — read it alongside this plan; section references below (§N) point into it.

## Global Constraints

- Next.js 16 conventions: request guard is `src/proxy.ts` exporting `proxy(request)` + `config.matcher` (verified in `node_modules/next/dist/docs/01-app/01-getting-started/16-proxy.md`). Read the relevant bundled doc before using any other Next API you are unsure of.
- Roles are exactly `super_admin`, `admin`, `teacher`, `parent` (lowercase enum `user_role`). Role home routes: `super_admin → /super-admin/dashboard`, `admin → /admin/dashboard`, `teacher → /teacher/dashboard`, `parent → /parent/dashboard`.
- Link code format `PREFIX-XXX-XXX`; alphabet `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (no `0 O 1 I`); `PREFIX` = `schools.link_code_prefix` (2–5 uppercase letters, Saint Jude's = `SJA`).
- Link-code hashing happens **inside Postgres**: `encode(extensions.digest(normalized_code || pepper, 'sha256'), 'hex')`, pepper read from Supabase Vault secret named `link_code_pepper`. (Clarifies spec §2 "server-side pepper": the DB is the server that hashes.) `LINK_CODE_PEPPER` env var is used by Next only to hash client IPs.
- Rate limit (spec §3): per `ip_hash`, ≤5 failed attempts / 15 min and ≤20 failed attempts / 60 min.
- Generic link-code error copy, exactly: `Invalid or expired link code.`
- Service-role key only in `src/lib/supabase/admin.ts` (first line `import 'server-only'`) and `scripts/`.
- Server actions return `ActionResult<T> = { ok: true; data: T } | { ok: false; error: string; fieldErrors?: Record<string, string[]> }`.
- Students are never hard-deleted; no `delete` policy on `students` for any role.
- No secrets in the repo. `.env.local` is git-ignored; `.env.example` lists variable names only.
- Every commit ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Prerequisites (once, before Task 1)

- Docker Desktop running (`docker info` succeeds). Local Supabase and all pgTAP/Playwright tests need it.
- Work on branch `feat/launch-mvp`.

## Review Focus

1. **Link code typed sloppily** — lowercase, spaces, missing or extra dashes (`sja 7kq-m2p`) must be accepted as the same code. → Task 5 pgTAP `redeem accepts unnormalized code` + Task 7 Vitest `normalizeLinkCode`.
2. **Parent signs up with an email that already exists** — must show a generic error and leave no orphan auth user, profile, or guardianship. → Task 10 Playwright `duplicate email signup leaves no orphan`.
3. **Whitespace-only approval summary / rejection note** — `'   '` must be refused like empty. → Task 4 pgTAP `approve rejects blank parent_summary`.
4. **Teacher removed from a class** — immediately loses read access to that class's students and their incidents, but still sees incidents they personally reported. → Task 3 pgTAP `teacher removed from class loses student access`.
5. **Session expires mid-form** — a server action called with no session returns `{ ok:false, error:'Your session has expired. Please sign in again.' }`, and a portal page redirects to `/auth/login?next=<original path>`, returning there after sign-in. → Task 8 Vitest `decideRoute preserves next` + Task 9 Playwright `login returns to next`.

---

## File Map

```
supabase/
  config.toml                                   # supabase init; auth site_url, redirect urls
  migrations/
    20261010000001_schema.sql                   # Task 2
    20261010000002_rls.sql                      # Task 3
    20261010000003_integrity.sql                # Task 4
    20261010000004_link_codes.sql               # Task 5
  seed.sql                                      # Task 6
  tests/database/
    000-setup-tests.sql                         # Task 2 (test helpers, local only)
    010-schema.test.sql                         # Task 2
    020-rls.test.sql                            # Task 3
    030-integrity.test.sql                      # Task 4
    040-link-codes.test.sql                     # Task 5
scripts/create-super-admin.ts                   # Task 6
src/
  proxy.ts                                      # Task 8
  lib/
    env.ts                                      # Task 1
    action-result.ts                            # Task 7
    auth.ts                                     # Task 7
    routing.ts                                  # Task 8 (pure decideRoute)
    link-code.ts                                # Task 7 (pure normalize/format)
    database.types.ts                           # Task 6 (generated)
    supabase/{server,browser,admin}.ts          # Task 7
  features/
    auth/      actions.ts schemas.ts            # Tasks 9, 10
    staff/     actions.ts queries.ts schemas.ts components/   # Task 11
    schools/   actions.ts queries.ts components/              # Task 11
    roster/    actions.ts queries.ts schemas.ts components/   # Task 12
    link-codes/actions.ts components/                         # Task 12
    guardians/ actions.ts queries.ts components/              # Tasks 10, 12
    classes/   actions.ts queries.ts schemas.ts components/   # Task 13
    incidents/ actions.ts queries.ts schemas.ts components/   # Tasks 14, 15
  app/ …                                        # per task
tests/
  unit/*.test.ts                                # Vitest
  e2e/*.spec.ts, e2e/helpers.ts                 # Playwright
.github/workflows/ci.yml                        # Task 17
```

Removed by Task 16: `src/services/portalService.ts`, `src/hooks/useAuth.ts`, `src/hooks/useUser.ts`, `src/lib/supabase.ts`, the payment/class fields in `src/types/index.ts` that no longer match the schema (replace with re-exports from `database.types.ts`).

---

### Task 1: Tooling, local Supabase, env validation

**Files:**
- Create: `supabase/config.toml` (via `supabase init`), `.env.example`, `src/lib/env.ts`, `vitest.config.ts`, `playwright.config.ts`, `tests/unit/env.test.ts`
- Modify: `package.json`, `next.config.ts`, `.gitignore`

**Interfaces:**
- Produces: `serverEnv(): { NEXT_PUBLIC_SUPABASE_URL: string; NEXT_PUBLIC_SUPABASE_ANON_KEY: string; SUPABASE_SERVICE_ROLE_KEY: string; LINK_CODE_PEPPER: string; NEXT_PUBLIC_SITE_URL: string }` and `publicEnv(): { NEXT_PUBLIC_SUPABASE_URL; NEXT_PUBLIC_SUPABASE_ANON_KEY; NEXT_PUBLIC_SITE_URL }`. Both parse `process.env` with Zod and throw `Error('Invalid environment: <var names>')`.
- npm scripts: `test` (vitest run), `test:db` (supabase test db), `test:e2e` (playwright test), `typecheck` (tsc --noEmit), `db:types` (`supabase gen types typescript --local > src/lib/database.types.ts`).

- [ ] **Step 1:** `npm i @supabase/ssr zod server-only` and `npm i -D vitest @playwright/test tsx`; `npx playwright install chromium`.
- [ ] **Step 2:** `supabase init` (answer no to IDE settings). In `config.toml` set `[auth] site_url = "http://localhost:3000"`, `additional_redirect_urls = ["http://localhost:3000/auth/callback"]`, `[auth.email] enable_confirmations = true`. Add `turbopack.root` = project dir in `next.config.ts` (silences the multi-lockfile warning seen earlier).
- [ ] **Step 3: Write failing test** `tests/unit/env.test.ts`:
  - `serverEnv throws listing missing vars` — with `process.env` stubbed empty, expect throw matching `/SUPABASE_SERVICE_ROLE_KEY/` and `/LINK_CODE_PEPPER/`.
  - `serverEnv rejects non-URL supabase url` — `NEXT_PUBLIC_SUPABASE_URL='nope'` throws `/NEXT_PUBLIC_SUPABASE_URL/`.
  - `serverEnv returns parsed values` when all five set (pepper must be ≥32 chars; a 31-char pepper throws).
- [ ] **Step 4:** `npm test -- env` → FAIL (module missing).
- [ ] **Step 5:** Implement `src/lib/env.ts` as specified.
- [ ] **Step 6:** `npm test -- env` → PASS.
- [ ] **Step 7:** `supabase start` succeeds; write `.env.local` from `supabase status -o env` values (URL, anon key, service role key), a random 48-char `LINK_CODE_PEPPER`, `NEXT_PUBLIC_SITE_URL=http://localhost:3000`. Write `.env.example` with names only. Confirm `.gitignore` covers `.env*` but not `.env.example` (add `!.env.example`).
- [ ] **Step 8:** `playwright.config.ts`: `webServer: { command: 'npm run dev -- --port 3000', url: 'http://localhost:3000', reuseExistingServer: true }`, `testDir: 'tests/e2e'`, chromium only, `workers: 1` (shared DB).
- [ ] **Step 9:** `npm run lint && npm run typecheck && npm test` pass. Commit `chore: add supabase local stack, vitest, playwright, env validation`.

---

### Task 2: Core schema

**Files:**
- Create: `supabase/migrations/20261010000001_schema.sql`, `supabase/tests/database/000-setup-tests.sql`, `supabase/tests/database/010-schema.test.sql`

**Interfaces:**
- Produces: all enums and tables exactly as spec §2 (names, columns, types, defaults, FKs, uniques, the `profiles` super-admin/school check, partial unique index `student_link_codes_one_active` on `(student_id) where revoked_at is null`), plus `updated_at` trigger on `incidents`. Extensions: `pgcrypto` (in `extensions` schema), `pgtap` (tests only, enabled in setup file).
- Produces test helpers (schema `tests`, created by `000-setup-tests.sql`, which has **no** `begin/rollback` so helpers persist in the local DB only):
  - `tests.create_school(name text, prefix text) returns uuid`
  - `tests.create_user(role user_role, school uuid, status profile_status default 'active') returns uuid` — inserts into `auth.users` and `profiles`.
  - `tests.authenticate_as(user_id uuid)` — `set local role authenticated` + `set_config('request.jwt.claims', json_build_object('sub', user_id, 'role','authenticated')::text, true)`.
  - `tests.authenticate_as_service_role()` and `tests.clear_authentication()` (back to `postgres`/anon claims).

- [ ] **Step 1: Write failing pgTAP** `010-schema.test.sql` (`begin; select plan(n); … select * from finish(); rollback;`):
  - `has_table` for all 10 tables; `has_type` for the 6 enums.
  - `super_admin must have null school` — inserting a `super_admin` profile with a school throws `23514`; an `admin` with null school throws `23514`.
  - `admission number unique per school` — duplicate `(school_id, admission_number)` throws `23505`; same number in another school succeeds.
  - `one active link code per student` — second non-revoked row throws `23505`; after setting `revoked_at` on the first, insert succeeds.
  - `guardianship pk prevents duplicates` — throws `23505`.
  - `incidents.updated_at advances on update`.
- [ ] **Step 2:** `supabase test db` → FAIL (tables missing).
- [ ] **Step 3:** Write the migration and the setup file. `supabase db reset`.
- [ ] **Step 4:** `supabase test db` → PASS.
- [ ] **Step 5:** Commit `feat(db): core schema and pgTAP harness`.

---

### Task 3: Helper functions and RLS policies

**Files:**
- Create: `supabase/migrations/20261010000002_rls.sql`, `supabase/tests/database/020-rls.test.sql`

**Interfaces:**
- Produces (all `security definer stable set search_path = public`): `auth_role() returns user_role`, `auth_school() returns uuid`, `teaches_student(p_student uuid) returns boolean` (student's `class_id` in caller's `class_teachers` rows or caller is that class's `homeroom_teacher_id`; withdrawn students excluded), `guards_student(p_student uuid) returns boolean`. Non-`active` profiles → `auth_role()` null.
- Produces: RLS enabled + policies implementing the spec §3 matrix for every table. `incidents` has **no** policy for `parent`. Teacher incident select = `reported_by = auth.uid() OR (teaches_student(student_id) AND status <> 'draft')`. `revoke all on student_link_codes, link_code_attempts from anon, authenticated`.
- Profile updates: admin may update only `full_name`, `status` — enforce via column-level `grant update (full_name, status) on profiles to authenticated` + policy; parent/teacher may update own `full_name` only (policy `id = auth.uid()`; status change by non-admin blocked in Task 4 trigger).

- [ ] **Step 1: Write failing pgTAP** `020-rls.test.sql`. Fixture: schools A and B; per school an admin, teacher (assigned to class 1), teacher2 (unassigned), parent guarding student S1 in class 1; student S2 in class 2; incidents on S1 in each status. Tests (each `authenticate_as` then `results_eq`/`is_empty`/`throws_ok`):
  - `admin A sees only school A students` (count = A's students; B's student invisible).
  - `admin cannot delete student` (delete affects 0 rows).
  - `teacher sees only taught students` (S1 yes, S2 no).
  - `teacher removed from class loses student access` — delete `class_teachers` row as admin, re-auth teacher: S1 not visible; teacher's own reported incident on S1 still visible; another teacher's submitted incident on S1 not visible.
  - `teacher cannot see other teachers' drafts`.
  - `parent sees only guarded children` and `parent cannot select incidents table` (`select count(*) from incidents` = 0 even with approved rows present).
  - `admin does not see drafts`.
  - `nobody authenticated can read student_link_codes` (throws `42501` permission denied for each role).
  - `cross-school: admin A cannot read school B profiles/classes/incidents/audit_log`.
  - `deactivated admin sees nothing` (status `deactivated` → zero students).
  - `parent cannot update another profile` and `admin cannot update profile email column` (throws `42501`).
- [ ] **Step 2:** `supabase test db` → FAIL.
- [ ] **Step 3:** Write the migration; `supabase db reset`.
- [ ] **Step 4:** `supabase test db` → PASS (010 and 020).
- [ ] **Step 5:** Commit `feat(db): RLS helpers and policies`.

---

### Task 4: Integrity triggers and audit log

**Files:**
- Create: `supabase/migrations/20261010000003_integrity.sql`, `supabase/tests/database/030-integrity.test.sql`

**Interfaces:**
- Produces triggers (spec §3 "Integrity triggers"):
  - `incidents_guard` (before insert/update): insert forces `status='draft'`, `school_id` = student's school, `reported_by = auth.uid()` (unless service role); update enforces the transition table below, immutability of `school_id/student_id/reported_by`, content edits only in `draft|rejected` by reporter, and sets `reviewed_by/reviewed_at` server-side on approve/reject.

    | from → to | who | requires |
    |---|---|---|
    | draft → submitted | reporter | — |
    | rejected → draft | reporter | — (`review_note` is kept for history) |
    | submitted → approved | admin of school | `btrim(parent_summary) <> ''` |
    | submitted → rejected | admin of school | `btrim(review_note) <> ''` |
    | approved → withdrawn | admin of school | — |

    Any other transition raises `P0001` with message `invalid incident transition: <from> -> <to>`.
  - `profiles_guard` (before update): `role`, `school_id`, `email` changes only when `auth.role() = 'service_role'`; `status` changes only by admin of same school or service role; admin cannot change a `super_admin` row.
  - `school_consistency` triggers on `students` (class must be same school), `class_teachers` (teacher must be `teacher|admin` of class's school), `classes` (homeroom teacher same school), `guardianships` (no check needed — created by service role function).
  - `audit()` trigger function writing `audit_log(school_id, actor_id=auth.uid(), action, entity, entity_id, details)` for: incidents status change (`incident.<to>`), profiles role/status change, students status change (`student.withdrawn`), guardianships insert/delete (`guardian.linked|unlinked`).
  - `audit_log`: revoke update/delete from all API roles; policy insert none (only definer functions/triggers write).

- [ ] **Step 1: Write failing pgTAP** `030-integrity.test.sql`:
  - `teacher submits own draft` ok; `teacher cannot approve` → `P0001`.
  - `approve rejects blank parent_summary` — `parent_summary='   '` → `P0001`; with text → ok, `reviewed_by` = admin id even if client set another uuid.
  - `reject requires note` (blank and null both fail).
  - `approved incident content is frozen` — teacher update of `description` fails; admin update of `title` fails.
  - `approved → withdrawn by admin` ok; `withdrawn → approved` fails.
  - `school_id immutable`.
  - `teacher insert forces draft and reporter` — insert with `status='approved'`, `reported_by=<other>` → stored as `draft`, reporter = caller.
  - `parent cannot change own role` and `admin cannot change role` → fail; `service role can change role` ok.
  - `student cannot join other school's class` → fail.
  - `audit rows written` — after approve, `audit_log` has `incident.approved` with actor = admin; `audit_log` update as admin → 0 rows / permission denied.
- [ ] **Step 2:** `supabase test db` → FAIL.
- [ ] **Step 3:** Write migration; `supabase db reset`.
- [ ] **Step 4:** `supabase test db` → PASS.
- [ ] **Step 5:** Commit `feat(db): incident state machine, profile guard, audit log`.

---

### Task 5: Link codes, rate limiting, parent incident view

**Files:**
- Create: `supabase/migrations/20261010000004_link_codes.sql`, `supabase/tests/database/040-link-codes.test.sql`

**Interfaces:**
- Produces:
  - `normalize_link_code(code text) returns text` — `upper`, strip everything not `[A-Z0-9]`; result is `PREFIX` + 6 chars (no dashes). Immutable.
  - `generate_link_code(p_student uuid) returns text` — security definer; caller must be admin of student's school (else `42501`); revokes existing active code; generates 6 chars from the alphabet with `extensions.gen_random_bytes`; stores hash + `code_last4`; audit `link_code.generated`; returns display form `SJA-7KQ-M2P`.
  - `revoke_link_code(p_student uuid) returns void` — admin only; audit `link_code.revoked`.
  - `verify_link_code(p_code text, p_ip_hash text) returns uuid` (school_id) and `redeem_link_code(p_code text, p_parent uuid, p_ip_hash text) returns uuid` (student_id) — `revoke execute from public, anon, authenticated; grant execute to service_role`. Both record into `link_code_attempts` and raise `P0001 'Invalid or expired link code.'` on miss or when the rate limit is exceeded (limit checked **before** comparing). `redeem` inserts guardianship `on conflict do nothing` and requires `p_parent` to be an `active` `parent` profile whose `school_id` equals the student's school (signup inserts the profile with that school before redeeming).
  - No parent-callable wrapper: "Add child" calls `redeem_link_code` from a server action with the admin client and `p_parent` = the session user's id.
  - View `parent_incidents` per spec §3; `grant select on parent_incidents to authenticated`.
- Vault: migration does **not** create the secret. `seed.sql` (Task 6) creates it locally; launch checklist creates it in prod. Functions raise `P0001 'link code pepper not configured'` if missing.

- [ ] **Step 1: Write failing pgTAP** `040-link-codes.test.sql` (insert a vault secret in the test transaction via `vault.create_secret('test-pepper-…','link_code_pepper')`):
  - `generate returns formatted code` — matches `^SJA-[A-HJ-NP-Z2-9]{3}-[A-HJ-NP-Z2-9]{3}$`; table stores no plaintext (`code_hash <> code`, `code_last4` = last 4 of normalized).
  - `teacher cannot generate` → `42501`.
  - `regenerate revokes previous` — old code fails redeem, new succeeds.
  - `redeem accepts unnormalized code` — `lower(code)` with spaces and no dashes redeems.
  - `redeem is idempotent` — second redeem by same parent no error, one guardianship row.
  - `two guardians share one code`.
  - `revoked code fails` with the exact message.
  - `authenticated role cannot call redeem` → `42501`.
  - `rate limit` — 5 bad attempts from `ip1`, then the **correct** code from `ip1` fails; correct code from `ip2` succeeds.
  - `parent_incidents shows only approved for own child` and exposes no `description` column (`hasnt_column('public','parent_incidents','description')`).
- [ ] **Step 2:** `supabase test db` → FAIL.
- [ ] **Step 3:** Write migration; `supabase db reset`.
- [ ] **Step 4:** `supabase test db` → all PASS.
- [ ] **Step 5:** Commit `feat(db): hashed link codes, rate-limited redemption, parent incident view`.

---

### Task 6: Seed, generated types, super-admin bootstrap

**Files:**
- Create: `supabase/seed.sql`, `scripts/create-super-admin.ts`, `src/lib/database.types.ts` (generated)
- Modify: `package.json` (script `create-super-admin`: `tsx scripts/create-super-admin.ts`)

**Interfaces:**
- Seed users (password `Password123!` for all, emails `<role>@stjude.test`, plus `teacher2@stjude.test`, `parent2@stjude.test`), contents per spec §2 "Seed data", vault secret `link_code_pepper` = `local-dev-pepper-not-for-production`. Seed prints nothing secret; document the seed logins in `README.md` "Local development".
- `create-super-admin.ts --email <e> --name <n>`: reads `NEXT_PUBLIC_SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`, calls `auth.admin.inviteUserByEmail`, inserts `profiles(role='super_admin', school_id=null, status='invited')`; exits non-zero with a message if a profile with that email exists.

- [ ] **Step 1:** Write `seed.sql`; `supabase db reset` completes with no errors; `supabase test db` still passes (tests create their own fixtures).
- [ ] **Step 2:** `npm run db:types`; confirm `Database['public']['Enums']['user_role']` exists.
- [ ] **Step 3:** Write the script; run it against local with `--email boss@stjude.test --name Boss`; verify the invite appears in Mailpit (`http://localhost:54324`) and a profile row exists; re-run → non-zero exit with "already exists".
- [ ] **Step 4:** Update README "Local development" (Docker, `supabase start`, `.env.local`, seed logins, test commands).
- [ ] **Step 5:** Commit `feat: seed data, generated db types, create-super-admin script`.

---

### Task 7: Supabase clients, auth helpers, pure utilities

**Files:**
- Create: `src/lib/supabase/server.ts`, `src/lib/supabase/browser.ts`, `src/lib/supabase/admin.ts`, `src/lib/auth.ts`, `src/lib/action-result.ts`, `src/lib/link-code.ts`, `tests/unit/action-result.test.ts`, `tests/unit/link-code.test.ts`

**Interfaces:**
- `createServerSupabase(): Promise<SupabaseClient<Database>>` (uses `await cookies()`; `setAll` wrapped in try/catch for server components).
- `createBrowserSupabase(): SupabaseClient<Database>`.
- `createAdminSupabase(): SupabaseClient<Database>` (no session persistence).
- `type Role = Database['public']['Enums']['user_role']`; `type Profile = Tables<'profiles'>`.
- `getProfile(): Promise<Profile | null>` — `auth.getUser()` (never `getSession()` on the server) then profile by id.
- `requireRole(...roles: Role[]): Promise<Profile>` — no user → `redirect('/auth/login')`; non-active or wrong role → `redirect(roleHome(profile.role))` or `/auth/login?error=inactive`.
- `requireActionRole(...roles: Role[]): Promise<Profile | ActionResult<never>>` — for server actions; no session → `fail(SESSION_EXPIRED)`.
- `roleHome(role: Role): string` (values in Global Constraints).
- `action-result.ts`: `ok<T>(data: T)`, `fail(error: string, fieldErrors?)`, `fromZodError(err: ZodError): ActionResult<never>`, `fromDbError(err: { code?: string; message: string }): ActionResult<never>`, `SESSION_EXPIRED = 'Your session has expired. Please sign in again.'`. `fromDbError` maps: `23505 → 'That already exists.'`, `42501 → 'You do not have permission to do that.'`, `P0001 →` the DB message verbatim (our triggers/functions write user-safe messages), anything else → `'Something went wrong. Please try again.'` and `console.error` the original.
- `link-code.ts`: `normalizeLinkCode(input: string): string` (mirror of SQL), `isPlausibleLinkCode(input: string): boolean` (normalized length 8–11 and alphabet-only after prefix).

- [ ] **Step 1: Write failing tests:**
  - `normalizeLinkCode('sja 7kq-m2p') === 'SJA7KQM2P'`; `normalizeLinkCode(' SJA-7KQ-M2P ') === 'SJA7KQM2P'`.
  - `isPlausibleLinkCode('hello') === false`; `isPlausibleLinkCode('SJA-7KQ-M2P') === true`; `isPlausibleLinkCode('SJA-0KQ-M2P') === false` (contains `0`).
  - `fromDbError({code:'23505'})`, `{code:'42501'}`, `{code:'P0001', message:'Invalid or expired link code.'}` → exact strings above; unknown code → generic string.
  - `fromZodError` builds `fieldErrors` keyed by path.
  - `roleHome('teacher') === '/teacher/dashboard'` (all four).
- [ ] **Step 2:** `npm test` → FAIL. **Step 3:** implement. **Step 4:** `npm test` → PASS; `npm run typecheck` PASS.
- [ ] **Step 5:** Commit `feat: supabase clients, auth guards, action result helpers`.

---

### Task 8: Route gating (proxy + portal layouts)

**Files:**
- Create: `src/lib/routing.ts`, `src/proxy.ts`, `src/app/(portals)/super-admin/layout.tsx`, `tests/unit/routing.test.ts`
- Modify: `src/app/(portals)/{admin,teacher,parent}/layout.tsx` (make them async server components calling `requireRole`; keep existing visual chrome; client-only nav pieces stay client components receiving `profile` props)

**Interfaces:**
- `decideRoute(pathname: string, role: Role | null): { action: 'next' } | { action: 'redirect'; to: string }` — pure:
  - portal prefixes `/super-admin`, `/admin`, `/teacher`, `/parent`.
  - `role === null` on portal path → `/auth/login?next=<encodeURIComponent(pathname)>`.
  - wrong portal → `roleHome(role)`.
  - signed-in user on `/auth/login` or `/auth/signup` → `roleHome(role)`.
  - everything else → `next`.
- `proxy(request)`: refresh session with `createServerClient` on request/response cookies, read role from `profiles` (single select by `auth.getUser()` id), apply `decideRoute`. `config.matcher` excludes `_next/static`, `_next/image`, `favicon.ico`, image extensions.

- [ ] **Step 1: Write failing tests** `routing.test.ts`:
  - `decideRoute preserves next` — `('/teacher/incidents/new', null)` → redirect `/auth/login?next=%2Fteacher%2Fincidents%2Fnew`.
  - `('/admin/students','parent')` → `/parent/dashboard`; `('/admin/students','admin')` → next; `('/super-admin/dashboard','admin')` → `/admin/dashboard` (prefix `/admin` must not match `/super-admin` incorrectly and vice versa).
  - `('/auth/login','teacher')` → `/teacher/dashboard`; `('/', null)` → next.
- [ ] **Step 2:** FAIL. **Step 3:** implement `routing.ts`, `proxy.ts`, layouts. **Step 4:** PASS.
- [ ] **Step 5:** Manual check with seed users in the browser: signed out `/admin/dashboard` → login; `parent@stjude.test` opening `/admin/dashboard` → parent dashboard.
- [ ] **Step 6:** Commit `feat: proxy route gating and server-side portal guards`.

---

### Task 9: Sign-in, password reset, invite acceptance

**Files:**
- Create: `src/features/auth/schemas.ts`, `src/features/auth/actions.ts`, `src/app/auth/callback/route.ts`, `src/app/auth/set-password/page.tsx`, `src/app/auth/reset/page.tsx`, `src/app/auth/forgot/page.tsx`, `tests/e2e/helpers.ts`, `tests/e2e/auth.spec.ts`
- Modify: `src/app/auth/login/page.tsx` (form posts to `signIn` via `useActionState`; keep design; show `?error=inactive` message)

**Interfaces:**
- `signIn(prev: ActionResult<null> | null, form: FormData): Promise<ActionResult<null>>` — on success `redirect(next ?? roleHome(role))`; `next` accepted only if it starts with `/` and not `//` (open-redirect guard). Wrong credentials → `'Incorrect email or password.'`. Profile `invited`/`deactivated` → sign out + `'Your account is not active. Contact your school administrator.'`
- `signOut(): Promise<void>` → `/auth/login`.
- `requestPasswordReset(prev, form)` → always `ok(null)` (no account enumeration); `redirectTo = SITE_URL/auth/callback?next=/auth/reset`.
- `GET /auth/callback?code=&next=` → `exchangeCodeForSession`, redirect to safe `next` or `/`.
- `setPassword(prev, form)` (used by both `/auth/set-password` and `/auth/reset`): Zod min 10 chars + confirm match; `auth.updateUser({ password })`; then admin client sets own profile `status='active'` **only where `id = user.id and status = 'invited'`**; redirect `roleHome`.
- `tests/e2e/helpers.ts`: `login(page, email, password = 'Password123!')`, `latestEmailLink(to: string): Promise<string>` (Mailpit API `GET http://localhost:54324/api/v1/messages`, then message body, extract first `/auth/v1/verify` URL), `resetDb()` (runs `supabase db reset` via `execSync` in `test.beforeAll` of each spec file).

- [ ] **Step 1: Write failing e2e** `auth.spec.ts`:
  - `login returns to next` — visit `/teacher/incidents`, land on login, sign in as teacher, end on `/teacher/incidents` (page may 404 until Task 14 — assert URL only).
  - `wrong password shows error`; `parent login lands on parent dashboard`.
  - `open redirect blocked` — `/auth/login?next=//evil.com` → after login URL host is localhost.
  - `password reset flow` — request reset for `teacher@stjude.test`, follow Mailpit link, set new password, sign out, sign in with new password.
- [ ] **Step 2:** `npm run test:e2e -- auth` → FAIL. **Step 3:** implement. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: server-side sign-in, password reset, invite acceptance`.

---

### Task 10: Parent signup and add-child

**Files:**
- Create: `src/lib/ip.ts`, `src/features/guardians/actions.ts`, `src/app/(portals)/parent/add-child/page.tsx`, `tests/unit/ip.test.ts`, `tests/e2e/parent-signup.spec.ts`
- Modify: `src/features/auth/actions.ts` (add `signUpParent`), `src/features/auth/schemas.ts`, `src/app/auth/signup/page.tsx` (wire form; keep design; add confirmation-sent state)

**Interfaces:**
- `hashIp(headers: Headers): string` in `src/lib/ip.ts` — first value of `x-forwarded-for`, else `x-real-ip`, else `'unknown'`; returns `sha256(ip + LINK_CODE_PEPPER)` hex via `node:crypto`. Server-only.
- `signUpParent(prev, form): Promise<ActionResult<{ email: string }>>` — order per spec §4: Zod (name 2–100, email, password ≥10, code `isPlausibleLinkCode`) → `admin.rpc('verify_link_code')` → `server.auth.signUp({ email, password, options: { emailRedirectTo: SITE_URL + '/auth/callback?next=/parent/dashboard', data: { full_name } } })` → admin insert profile (`parent`, school from verify, `active`) → `admin.rpc('redeem_link_code', { p_parent: user.id })`. Failure after user creation → `admin.auth.admin.deleteUser(user.id)` then generic failure. Existing email (Supabase returns a user with empty `identities` or an error) → `'We could not create your account. If you already have one, sign in instead.'`, no cleanup of the existing user.
- `addChild(prev, form): Promise<ActionResult<{ studentName: string }>>` — `requireActionRole('parent')`; `admin.rpc('redeem_link_code', { p_parent: profile.id })`; verifies returned student's `school_id === profile.school_id` (else delete the new guardianship and fail generic).

- [ ] **Step 1: Write failing tests:**
  - Vitest `hashIp uses first forwarded ip` (`'1.1.1.1, 2.2.2.2'` and `'1.1.1.1'` hash equal) and `hashIp falls back to unknown`.
  - Add to `tests/e2e/helpers.ts`: `generateCodeFor(admissionNumber: string): Promise<string>` — runs `psql "$SUPABASE_DB_URL"` (from `supabase status -o env`) with one transaction: `set local role authenticated; select set_config('request.jwt.claims', '{"sub":"<seed admin id>","role":"authenticated"}', true); select generate_link_code(id) from students where admission_number = $1;` and returns the code. `countRows(table: string): Promise<number>` via the same psql path.
  - e2e `parent signs up with code` — `generateCodeFor` a seed student, sign up, follow the Mailpit confirmation link, sign in, see the child's name on the dashboard.
  - e2e `bad code shows generic error and creates no user` — count `auth.users` before/after via psql: equal.
  - e2e `duplicate email signup leaves no orphan` — sign up with `parent@stjude.test` + valid code: generic error; `profiles`, `auth.users`, `guardianships` counts unchanged.
  - e2e `add child with second code` — parent adds sibling, both appear.
- [ ] **Step 2:** FAIL. **Step 3:** implement. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: parent signup and add-child via hashed link codes`.

---

### Task 11: Staff invites and schools (super-admin)

**Files:**
- Create: `src/features/staff/{schemas,actions,queries}.ts`, `src/features/staff/components/{InviteStaffForm,StaffTable}.tsx`, `src/features/schools/{actions,queries}.ts`, `src/features/schools/components/{CreateSchoolForm,SchoolList}.tsx`, `src/app/(portals)/admin/staff/page.tsx`, `src/app/(portals)/super-admin/schools/[id]/page.tsx`, `tests/e2e/staff.spec.ts`
- Modify: `src/app/(portals)/super-admin/dashboard/page.tsx` (server component listing schools + create form; drop old `portalService` calls)

**Interfaces:**
- `inviteStaff(prev, form): Promise<ActionResult<{ email: string }>>` — `requireActionRole('admin','super_admin')`; Zod `{ fullName, email, role: 'teacher'|'admin', schoolId? }`; admin may only target own school (ignore submitted `schoolId`); super-admin must supply `schoolId`. `admin.auth.admin.inviteUserByEmail(email, { redirectTo: SITE_URL + '/auth/callback?next=/auth/set-password', data: { full_name } })` → insert profile `status='invited'`; on insert failure delete auth user. Existing email → `'A user with that email already exists.'`
- `resendInvite(profileId: string): Promise<ActionResult<null>>` — only for `invited` profiles in caller's school.
- `cancelInvite(profileId: string): Promise<ActionResult<null>>` — only `invited`; `admin.auth.admin.deleteUser` (cascade removes profile).
- `setStaffStatus(profileId: string, status: 'active'|'deactivated'): Promise<ActionResult<null>>` — via **server** client (RLS + trigger enforce); admins cannot deactivate themselves (`'You cannot deactivate your own account.'`).
- `listStaff(schoolId: string): Promise<Profile[]>` (teachers + admins).
- `createSchool(prev, form)` — super-admin; Zod `name`, `slug` (`^[a-z0-9-]{3,40}$`), `linkCodePrefix` (`^[A-Z]{2,5}$`).
- `listSchools(): Promise<(School & { adminCount: number })[]>`.

- [ ] **Step 1: Write failing e2e** `staff.spec.ts`:
  - `admin invites teacher who accepts` — invite `newteacher@stjude.test`, row shows "Invited"; open Mailpit link; set password; lands on `/teacher/dashboard`; admin's table now shows "Active".
  - `cancel invite removes user`; `admin cannot invite into another school` (tamper hidden `schoolId` via `page.evaluate` → staff created in admin's own school).
  - `deactivated teacher cannot sign in` (message from Task 9).
  - `super-admin creates school and invites its admin`.
- [ ] **Step 2:** FAIL. **Step 3:** implement. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: staff invites and school management`.

---

### Task 12: Students, link codes, guardians (admin)

**Files:**
- Create: `src/features/roster/{schemas,actions,queries}.ts`, `src/features/roster/components/{StudentTable,StudentForm,WithdrawButton}.tsx`, `src/features/link-codes/actions.ts`, `src/features/link-codes/components/LinkCodePanel.tsx`, `src/features/guardians/queries.ts`, `src/features/guardians/components/GuardianList.tsx`, `src/app/(portals)/admin/students/page.tsx`, `src/app/(portals)/admin/students/[id]/page.tsx`, `src/app/(portals)/admin/students/new/page.tsx`, `tests/unit/roster-schemas.test.ts`, `tests/e2e/roster.spec.ts`

**Interfaces:**
- `studentSchema` (Zod): `firstName`, `lastName` (1–80, trimmed), `admissionNumber` (1–30, trimmed, uppercased), `dateOfBirth` (optional ISO date, not in the future), `classId` (optional uuid).
- `createStudent(prev, form): Promise<ActionResult<{ id: string }>>`, `updateStudent(id: string, prev, form)`, `withdrawStudent(id: string)`, `reinstateStudent(id: string)` — all via server client (`school_id` = caller's school, set server-side).
- `listStudents(params: { q?: string; classId?: string; status?: 'active'|'withdrawn' }): Promise<StudentRow[]>` where `StudentRow = Student & { className: string | null; guardianCount: number }`. `q` uses `ilike` on names/admission number **via parameterised filters** (`.or()` built only from escaped values — escape `%`, `_`, `,`, `(`, `)`), max 200 rows.
- `getStudent(id: string)`.
- `generateLinkCode(studentId: string): Promise<ActionResult<{ code: string }>>` → `server.rpc('generate_link_code')`; `revokeLinkCode(studentId)`. `LinkCodePanel` shows the full code once with a copy button and a "this code won't be shown again" note; afterwards shows `•••• <last4>` and "Regenerate".
- `listGuardians(studentId: string)`; `unlinkGuardian(parentId: string, studentId: string)`.

- [ ] **Step 1: Write failing tests:**
  - Vitest `studentSchema trims and uppercases admission number`, `rejects future date of birth`, `rejects empty last name`.
  - Vitest `escapeIlike('50%_off,(x)')` (put `escapeIlike` in `src/features/roster/queries.ts`, exported) returns the escaped string.
  - e2e `admin creates student and generates code` — create, generate, code matches format, reload shows only last 4.
  - e2e `duplicate admission number shows friendly error` (`That already exists.`).
  - e2e `withdraw keeps history` — withdrawn student disappears from default list, appears under "Withdrawn" filter; parent still sees child.
  - e2e `unlink guardian` — parent no longer sees child after unlink.
- [ ] **Step 2:** FAIL. **Step 3:** implement. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: student roster, link codes, guardian management`.

---

### Task 13: Classes (admin) and teacher class views

**Files:**
- Create: `src/features/classes/{schemas,actions,queries}.ts`, `src/features/classes/components/{ClassForm,ClassTeachersEditor,ClassStudentsEditor}.tsx`, `src/app/(portals)/admin/classes/page.tsx`, `src/app/(portals)/admin/classes/[id]/page.tsx`, `src/app/(portals)/teacher/classes/page.tsx`, `src/app/(portals)/teacher/classes/[id]/page.tsx`, `src/app/(portals)/teacher/students/[id]/page.tsx`, `tests/e2e/classes.spec.ts`

**Interfaces:**
- `classSchema`: `name` (1–60), `academicYear` (`^\d{4}-\d{4}$` and second year = first + 1), `homeroomTeacherId` (optional uuid).
- `createClass`, `updateClass(id)`, `setClassTeachers(classId: string, teacherIds: string[])` (diff insert/delete), `assignStudents(classId: string, studentIds: string[])`, `removeStudentFromClass(studentId: string)`.
- `listClasses(): Promise<ClassRow[]>` with `teacherNames: string[]`, `studentCount: number`; `listMyClasses()` for teacher (RLS does the filtering); `getClassWithStudents(id)`; `listMyStudents(): Promise<Pick<Student,'id'|'firstName'|'lastName'|'classId'>[]>` — active students the teacher can see (RLS), sorted by last name; used by Task 14's student picker.
- Teacher student detail shows profile, class, and that student's incidents visible to the teacher (from Task 14 queries; render empty list until then).

- [ ] **Step 1: Write failing e2e** `classes.spec.ts`:
  - `admin creates class, assigns teacher and students`; teacher sees class and its students.
  - `invalid academic year rejected` (`2026-2028`).
  - `teacher cannot open other class` — `/teacher/classes/<other id>` shows not-found page.
  - `unassigning teacher removes access` (Review Focus 4, UI level).
- [ ] **Step 2:** FAIL. **Step 3:** implement. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: class management and teacher class views`.

---

### Task 14: Incidents — teacher side

**Files:**
- Create: `src/features/incidents/{schemas,actions,queries}.ts`, `src/features/incidents/components/{IncidentForm,IncidentList,IncidentStatusBadge}.tsx`, `src/app/(portals)/teacher/incidents/page.tsx`, `src/app/(portals)/teacher/incidents/new/page.tsx`, `src/app/(portals)/teacher/incidents/[id]/page.tsx`, `tests/unit/incident-schemas.test.ts`, `tests/e2e/incidents-teacher.spec.ts`

**Interfaces:**
- `incidentSchema`: `studentId` uuid, `type` enum, `severity` enum, `title` (3–120), `description` (10–5000), `occurredAt` (ISO datetime, not more than 5 minutes in the future, not older than 1 year).
- `createIncident(prev, form): Promise<ActionResult<{ id: string }>>` (server client; DB forces draft/reporter); `updateIncident(id, prev, form)`; `submitIncident(id: string)`; `reopenIncident(id: string)` (`rejected → draft`).
- `listTeacherIncidents(filter: 'draft'|'submitted'|'rejected'|'approved'|'all')`, `getIncident(id)`, `listIncidentsForStudent(studentId)`.
- Student picker on the form lists only `listMyStudents()` (taught, active).
- `IncidentStatusBadge` labels: Draft, Awaiting review, Changes requested (rejected), Shared with parents (approved), Withdrawn.

- [ ] **Step 1: Write failing tests:**
  - Vitest `incidentSchema rejects future occurredAt` and `rejects short description`.
  - e2e `teacher drafts, edits, submits`; after submit, edit button gone and form read-only.
  - e2e `rejected incident shows review note and can be reopened and resubmitted`.
  - e2e `teacher cannot log incident for untaught student` — tamper `studentId` → `You do not have permission to do that.`
- [ ] **Step 2:** FAIL. **Step 3:** implement. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: teacher incident logging`.

---

### Task 15: Incidents — admin review, audit log, admin dashboard

**Files:**
- Create: `src/features/incidents/components/{ReviewPanel,ReviewQueue}.tsx`, `src/app/(portals)/admin/incidents/page.tsx`, `src/app/(portals)/admin/incidents/[id]/page.tsx`, `src/app/(portals)/admin/audit/page.tsx`, `tests/e2e/incidents-admin.spec.ts`
- Modify: `src/features/incidents/actions.ts` (add review actions), `src/features/incidents/queries.ts`, `src/app/(portals)/admin/dashboard/page.tsx` (server component)

**Interfaces:**
- `approveIncident(id: string, prev, form): Promise<ActionResult<null>>` — Zod `parentSummary` trimmed 10–2000; prefilled in UI from teacher's `description` so admin edits rather than writes from scratch.
- `rejectIncident(id: string, prev, form)` — `reviewNote` trimmed 5–2000.
- `withdrawIncident(id: string)` — confirmation dialog in UI.
- `listReviewQueue()` (submitted, oldest first), `listSchoolIncidents(filter)`.
- `listAuditLog(params: { page: number })` — 50 per page, newest first, actor name joined.
- `getAdminDashboard(): Promise<{ activeStudents: number; activeStaff: number; pendingInvites: number; awaitingReview: number; recentApproved: IncidentRow[] }>`.

- [ ] **Step 1: Write failing e2e** `incidents-admin.spec.ts`:
  - `admin approves with edited summary` — summary saved, status "Shared with parents", dashboard `awaitingReview` decremented.
  - `admin rejects with note` — teacher sees note (cross-check with Task 14 flow).
  - `blank summary refused` — whitespace-only shows field error.
  - `audit log lists approval` with admin's name.
  - `withdraw hides from parent` (verified in Task 16 spec too).
- [ ] **Step 2:** FAIL. **Step 3:** implement. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: admin incident review, audit log, admin dashboard`.

---

### Task 16: Parent and teacher dashboards, navigation, legacy removal

**Files:**
- Create: `src/features/guardians/components/ChildCard.tsx`, `src/app/(portals)/parent/children/[id]/page.tsx`, `src/app/(portals)/{admin,teacher,parent,super-admin}/{error,not-found}.tsx`, `tests/e2e/parent-portal.spec.ts`
- Modify: `src/app/(portals)/parent/dashboard/page.tsx`, `src/app/(portals)/teacher/dashboard/page.tsx` (server components), `src/components/layout/{Sidebar,BottomNav,ParentBottomNav,TeacherTopBar,ParentTopBar,TopHeader}.tsx` (real hrefs, sign-out button using `signOut`, no `href="#"`), `src/types/index.ts`
- Delete: `src/services/portalService.ts`, `src/hooks/useAuth.ts`, `src/hooks/useUser.ts`, `src/lib/supabase.ts`

**Interfaces:**
- `listMyChildren(): Promise<ChildSummary[]>` where `ChildSummary = { id; firstName; lastName; className: string | null; homeroomTeacher: string | null; latestUpdate: { title: string; occurredAt: string } | null }`.
- `getChild(id: string)` (RLS-filtered; null → `notFound()`), `listChildUpdates(studentId: string)` reading **only** `parent_incidents`.
- Teacher dashboard: `listMyClasses()`, `listTeacherIncidents('all')` latest 5, count of `rejected`.
- Nav items per portal: Admin — Dashboard, Students, Classes, Staff, Incidents, Audit log. Teacher — Dashboard, My classes, Incidents. Parent — Home, Add child. Super-admin — Schools.

- [ ] **Step 1: Write failing e2e** `parent-portal.spec.ts`:
  - `parent sees only approved parent summary` — after Task 15 approval, child page shows `parent_summary` text and **not** the teacher's `description` text; submitted/rejected/draft incidents absent.
  - `other parent cannot see child` — `parent2` visiting `/parent/children/<S1>` gets not-found.
  - `withdrawn incident disappears`.
  - `no dead links` — for each portal, collect all `a[href]` in nav; none equal `#`; each navigates to a 200 page.
- [ ] **Step 2:** FAIL. **Step 3:** implement and delete legacy files; `grep -r "portalService\|useAuth\|useUser\|@/lib/supabase'" src` returns nothing.
- [ ] **Step 4:** `npm run lint && npm run typecheck && npm test && npm run test:db && npm run test:e2e` all PASS.
- [ ] **Step 5:** Commit `feat: parent and teacher dashboards, real navigation; remove legacy client data layer`.

---

### Task 17: End-to-end happy path and CI

**Files:**
- Create: `tests/e2e/launch-flow.spec.ts`, `.github/workflows/ci.yml`, `docs/launch-checklist.md`

**Interfaces:**
- CI job (ubuntu-latest, Node 24): `npm ci` → `npm run lint` → `npm run typecheck` → `npm test` → `supabase/setup-cli@v1` (pin `version: 2.119.0`) → `supabase start` → write `.env.local` from `supabase status -o env` + generated pepper → `supabase test db` → `npx playwright install --with-deps chromium` → `npm run test:e2e`. Upload Playwright report on failure.

- [ ] **Step 1: Write** `launch-flow.spec.ts` — single test, spec §6 flow end to end on a fresh `db reset`: admin invites teacher → teacher accepts → admin creates class, assigns teacher and a student, generates code → parent signs up with code and confirms → teacher logs and submits incident → admin approves with edited summary → parent sees edited summary only → `parent2` cannot see it → signed-out access to each portal redirects to login.
- [ ] **Step 2:** `npm run test:e2e -- launch-flow` → PASS (all features exist by now; if it fails, fix the owning task's code, not the test).
- [ ] **Step 3:** Write `ci.yml`; push branch; CI green.
- [ ] **Step 4:** Write `docs/launch-checklist.md` from spec §7, adding: create Vault secret `link_code_pepper` in production (`select vault.create_secret('<64 random chars>', 'link_code_pepper');`), set `LINK_CODE_PEPPER` in Vercel, run `create-super-admin` against prod.
- [ ] **Step 5:** Commit `test: launch flow e2e; ci: lint, types, unit, pgTAP, playwright; docs: launch checklist`.
