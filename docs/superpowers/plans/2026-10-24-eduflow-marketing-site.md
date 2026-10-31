# EduFlow Product Site Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Public product pages inside the EduFlow app (home, security & POPIA, demo request, privacy, terms) that turn school visitors into stored, emailed demo requests managed by the super-admin.

**Architecture:** A `(marketing)` route group with its own layout replaces the old portal-picker home page. Demo requests are inserted by a server action through the service-role client after Zod validation, honeypot and rate-limit checks; RLS lets only the super-admin read/update them. Notification email goes through the Resend HTTP API and never blocks the save.

**Tech Stack:** Next.js 16.2.3 App Router, React 19, Tailwind 4, Supabase (Postgres RLS, pgTAP), Zod 4, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-10-24-eduflow-marketing-site-design.md`

## Global Constraints

- **No fabricated content:** no testimonials, customer logos, user counts, ratings, awards or certifications; no stock photos of people. Screenshots from the real app with seed data only. Security copy states implemented controls only (spec §2.2).
- South African English; POPIA referenced; school = responsible party, EduFlow = operator.
- Fonts/colours/classes from the app (`src/app/layout.tsx` fonts; `src/components/ui/form-styles.ts`).
- Learner bands exactly: `under_200`, `200_500`, `500_1000`, `over_1000` (labels "Under 200", "200–500", "500–1,000", "1,000+").
- Rate limit: ≥3 requests per `hashIp` in 60 min, or ≥50 overall in 60 min → `We've received several requests already. Please try again later or email us.`
- Success copy exactly: `Thanks — we'll be in touch within two working days.`
- Consent label exactly: `I agree that EduFlow may use these details to contact me about a demo, as described in the privacy policy.`
- Legal pages begin with: `Draft — to be reviewed by a legal adviser before launch.`
- Optional env: `RESEND_API_KEY`, `DEMO_NOTIFY_EMAIL`, `EMAIL_FROM`, `NEXT_PUBLIC_CONTACT_EMAIL` (absent locally and in CI).
- **Machine safety (8 GB Mac):** never start `next dev` from a shell; Playwright's webServer (port 3100) is the only dev server; run e2e with `NODE_OPTIONS=--max-old-space-size=1536`; Colima stays at 2 CPU / 2.5 GB; start Supabase with `supabase start -x studio,imgproxy,vector,logflare,edge-runtime,supavisor,realtime,storage-api`.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Double-click on "Request a demo"** — must create one request, not two. → Task 4 e2e `submit button is disabled while sending` (button `disabled` after click until result).
2. **Mixed-case or padded email** (`  Thandi@School.co.za `) — stored lowercase and trimmed. → Task 2 unit `lowercases and trims email`.
3. **Overlong message (2,001 chars) or phone with letters** — field error, nothing saved. → Task 2 unit `rejects message over 2000 chars` and `rejects phone with letters`.
4. **Signed-in but deactivated user on `/`** — header shows "Sign in", not "Go to dashboard". → Task 3 e2e `deactivated user sees Sign in`.
5. **Email provider not configured in production** — request is still saved and visitor sees success. → covered locally (no env) by Task 4 e2e `visitor requests a demo`; Task 2 unit `sendEmail returns ok:false without env and does not fetch`.

---

## File Map

```
supabase/migrations/20261024000001_demo_requests.sql      # Task 1
supabase/tests/database/080-demo-requests.test.sql        # Task 1
src/lib/database.types.ts                                 # Task 1 (regenerated)
src/lib/env.ts                                            # Task 2 (optional email env)
src/lib/email.ts                                          # Task 2
src/features/demo-requests/{schemas,actions,queries}.ts   # Tasks 2, 5
src/features/demo-requests/components/DemoRequestForm.tsx # Task 4
src/features/demo-requests/components/DemoRequestTable.tsx# Task 5
src/app/(marketing)/layout.tsx                            # Task 3
src/app/(marketing)/page.tsx                              # Task 3 (replaces src/app/page.tsx)
src/app/(marketing)/security/page.tsx                     # Task 3
src/app/(marketing)/privacy/page.tsx, terms/page.tsx      # Task 3
src/app/(marketing)/demo/page.tsx                         # Task 4
src/components/marketing/{SiteHeader,SiteFooter,RoleCard,Screenshot}.tsx  # Task 3
src/app/(portals)/super-admin/demo-requests/page.tsx      # Task 5
scripts/capture-screenshots.ts, public/screenshots/*.png  # Task 6
tests/unit/demo-request-schema.test.ts, tests/unit/email.test.ts          # Task 2
tests/e2e/marketing.spec.ts                               # Tasks 3–5
docs/launch-checklist.md, .env.example, README.md         # Task 6
```

---

### Task 1: `demo_requests` table and access rules

**Files:** Create `supabase/migrations/20261024000001_demo_requests.sql`, `supabase/tests/database/080-demo-requests.test.sql`; regenerate `src/lib/database.types.ts`.

**Interfaces:**
- Produces: enums `learner_band` (`under_200`,`200_500`,`500_1000`,`over_1000`), `demo_request_status` (`new`,`contacted`,`closed`); table `demo_requests` exactly as spec §3.1; RLS enabled; policies `demo_requests_super_admin_select`, `demo_requests_super_admin_update` (`auth_role() = 'super_admin'`); `revoke all ... from anon, authenticated`, then `grant select, update (status, internal_note) on demo_requests to authenticated`; `updated_at` trigger via `public.set_updated_at()`; index on `(created_at)` and `(ip_hash, created_at)`.

- [ ] **Step 1: Write failing pgTAP** `080-demo-requests.test.sql` (fixture: one school, super_admin, admin, teacher, parent via `tests.create_user`; insert two requests as postgres):
  - `has_table('public','demo_requests')`.
  - `super_admin sees all requests` → count 2.
  - `super_admin can update status and note` → update `status='contacted', internal_note='called'` affects 1 row.
  - `super_admin cannot update email` → `throws_ok(... '42501')`.
  - `admin/teacher/parent see no requests` → each count 0.
  - `authenticated cannot insert` and `anon cannot insert` → `throws_ok(... '42501')` (anon: `set local role anon`).
  - `updated_at advances on update`.
- [ ] **Step 2:** `npm run test:db` → FAIL (table missing).
- [ ] **Step 3:** Write the migration; `supabase db reset`.
- [ ] **Step 4:** `npm run test:db` → all files PASS; `npm run db:types`; `npm run typecheck` passes.
- [ ] **Step 5:** Commit `feat(db): demo_requests table, super-admin-only access`.

---

### Task 2: Demo request validation, email and server action

**Files:** Create `src/features/demo-requests/schemas.ts`, `src/features/demo-requests/actions.ts`, `src/lib/email.ts`, `tests/unit/demo-request-schema.test.ts`, `tests/unit/email.test.ts`. Modify `src/lib/env.ts`.

**Interfaces:**
- Consumes: `hashIp(headers)` (`src/lib/ip.ts`), `createAdminSupabase()`, `ok/fail/fromZodError/ActionResult`, `publicEnv()`.
- Produces:
  - `LEARNER_BANDS` (const tuple) and `LEARNER_BAND_LABEL: Record<LearnerBand, string>`; `demoRequestSchema` (fields/rules spec §2.3; `email` trimmed+lowercased; `phone` optional, blank → undefined, `/^[+0-9 ()-]{7,20}$/`; `message` optional ≤2000, blank → undefined; `consent` must equal `"on"` with message `Please agree so we can contact you.`); `isHoneypotFilled(form: FormData): boolean` (true when `website` is a non-empty string).
  - `emailEnv(): { apiKey: string; to: string; from: string } | null` in `env.ts` (null when any of `RESEND_API_KEY`, `DEMO_NOTIFY_EMAIL`, `EMAIL_FROM` is missing); `contactEmail(): string | null` (`NEXT_PUBLIC_CONTACT_EMAIL`).
  - `sendEmail(msg: { to: string; subject: string; text: string }): Promise<{ ok: boolean }>` — POST `https://api.resend.com/emails` with `Authorization: Bearer <apiKey>`, JSON `{ from, to, subject, text }`; without `emailEnv()` → `console.warn("email not configured")`, return `{ ok: false }` without calling fetch; non-2xx or thrown → `console.error`, `{ ok: false }`.
  - `submitDemoRequest(prev: ActionResult<null> | null, form: FormData): Promise<ActionResult<null>>` — order exactly spec §3.2 (validate → honeypot → rate limit → insert → notify → ok). Notification: to `emailEnv().to`, subject `New demo request: ${schoolName}`, text with every field, learner label, and `${SITE_URL}/super-admin/demo-requests`. Insert errors → `console.error` + `fail("Something went wrong. Please try again.")`.

- [ ] **Step 1: Write failing tests:**
  - schema: `accepts a complete request`; `lowercases and trims email`; `requires consent`; `rejects unknown learner band`; `rejects message over 2000 chars`; `rejects phone with letters`; `blank optional fields become undefined`.
  - `isHoneypotFilled`: true for `website=x`, false when absent or `""`.
  - email: `sendEmail returns ok:false without env and does not fetch` (stub `fetch` with `vi.fn()`; expect not called); `sendEmail posts to Resend with bearer key` (stub env + fetch resolving `{ ok: true }`; assert URL, `Authorization` header, body `to/subject`).
- [ ] **Step 2:** `npm test` → FAIL (modules missing).
- [ ] **Step 3:** Implement as specified.
- [ ] **Step 4:** `npm test` PASS, `npm run typecheck` PASS. (The action is exercised end to end in Task 4.)
- [ ] **Step 5:** Commit `feat: demo request validation, email notification, submit action`.

---

### Task 3: Marketing layout and content pages

**Files:** Create `src/app/(marketing)/layout.tsx`, `src/app/(marketing)/page.tsx`, `src/app/(marketing)/security/page.tsx`, `src/app/(marketing)/privacy/page.tsx`, `src/app/(marketing)/terms/page.tsx`, `src/components/marketing/{SiteHeader,SiteFooter,RoleCard,Screenshot}.tsx`, `tests/e2e/marketing.spec.ts`. Delete `src/app/page.tsx`.

**Interfaces:**
- Consumes: `getProfile()`, `roleHome()`, `contactEmail()`.
- Produces: `SiteHeader({ dashboardHref }: { dashboardHref: string | null })` (client component only for the mobile menu toggle; links per spec §2); `SiteFooter({ contact }: { contact: string | null })`; `Screenshot({ src, alt }: { src: string; alt: string })` — renders `next/image` when the file exists in `public/screenshots/`, otherwise a neutral bordered placeholder box with the alt text (screenshots arrive in Task 6). Layout computes `dashboardHref = profile?.status === 'active' ? roleHome(profile.role) : null`.
- Copy: headline/sections exactly as spec §2.1–§2.4. Each page exports `metadata` (title `"<Page> · EduFlow"`, home `"EduFlow — school-to-home communication your staff can trust"`).

- [ ] **Step 1: Write failing e2e** in `marketing.spec.ts`:
  - `home explains EduFlow` — `/` shows heading "School-to-home communication your staff can trust." and the four role headings (School office, Teachers, Administrators, Parents).
  - `no dead links on public pages` — for `/`, `/security`, `/privacy`, `/terms`: collect `header a[href], footer a[href]`, none equal `#`, every in-site href returns 200 (`/demo` exists from this task as a placeholder).
  - `legal pages are marked as drafts` — `/privacy` and `/terms` show `Draft — to be reviewed by a legal adviser before launch.`
  - `signed-in admin sees Go to dashboard` — login admin, visit `/`, link "Go to dashboard" has `href="/admin/dashboard"`.
  - `deactivated user sees Sign in` — log in as teacher2, then `sql` set teacher2's status to `deactivated`, visit `/` → header shows "Sign in" and no "Go to dashboard" link.
  - `mobile menu opens` — viewport 375×812, click "Menu", "Security & POPIA" link visible.
- [ ] **Step 2:** `NODE_OPTIONS=--max-old-space-size=1536 npx playwright test marketing --timeout=20000` → FAIL.
- [ ] **Step 3:** Implement layout, components, pages; add `src/app/(marketing)/demo/page.tsx` as a minimal placeholder heading "Request a demo" (replaced in Task 4); delete `src/app/page.tsx`.
- [ ] **Step 4:** marketing spec PASS; `npm run lint`, `npm run typecheck` PASS.
- [ ] **Step 5:** Commit `feat: product site layout, home, security and legal pages`.

---

### Task 4: Request a demo page

**Files:** Create `src/features/demo-requests/components/DemoRequestForm.tsx`; replace `src/app/(marketing)/demo/page.tsx`; extend `tests/e2e/marketing.spec.ts`.

**Interfaces:**
- Consumes: `submitDemoRequest`, `LEARNER_BANDS`, `LEARNER_BAND_LABEL`, `form-styles`.
- Produces: `DemoRequestForm()` — `useActionState(submitDemoRequest)`; fields/names spec §2.3; honeypot `website` input inside a visually hidden wrapper (`aria-hidden`, `tabIndex={-1}`, `autoComplete="off"`, label "Leave this empty"); submit button disabled while pending; on `ok` replaces the form with the success copy; field errors shown under each field.

- [ ] **Step 1: Write failing e2e** (each test starts with `sql("delete from public.demo_requests;")`):
  - `visitor requests a demo` — fill all fields + consent, submit → success copy; `sql` count of rows with `school_name='Hillview Primary'` = 1 and `email` stored lowercase when entered as `Head@Hillview.co.za`.
  - `honeypot submissions are not saved` — set `website` via `page.evaluate`, submit → success copy; row count 0.
  - `fourth request in an hour is refused` — insert 3 rows via `sql` with the same `ip_hash` as the test client: obtain it by first submitting one real request and reading its `ip_hash`, then insert 2 more with that hash; 4th submit → rate-limit copy.
  - `consent is required` — submit without ticking → `Please agree so we can contact you.`; row count 0.
  - `submit button is disabled while sending` — click submit, immediately expect button `toBeDisabled()`; afterwards row count 1.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** marketing spec PASS.
- [ ] **Step 5:** Commit `feat: request-a-demo page`.

---

### Task 5: Super-admin demo request management

**Files:** Create `src/features/demo-requests/queries.ts`, `src/features/demo-requests/components/DemoRequestTable.tsx`, `src/app/(portals)/super-admin/demo-requests/page.tsx`. Modify `src/features/demo-requests/actions.ts` (add `updateDemoRequest`), `src/app/(portals)/super-admin/layout.tsx` (nav link + new count), `src/app/(portals)/super-admin/dashboard/page.tsx` and `src/features/schools/components/CreateSchoolForm.tsx` (pre-fill `name` from `?name=`).

**Interfaces:**
- Produces: `listDemoRequests(): Promise<DemoRequestRow[]>` (newest first; server client; RLS); `countNewDemoRequests(): Promise<number>`; `updateDemoRequest(id: string, patch: { status?: 'new'|'contacted'|'closed'; internalNote?: string }): Promise<ActionResult<null>>` — `requireActionRole('super_admin')`, `isUuid(id)` else permission error, server client update of `status`/`internal_note` only, 0 rows → `You do not have permission to do that.`; `CreateSchoolForm({ defaultName }: { defaultName?: string })`.
- Table: date via `formatDateTime`, school, name/role, email (mailto) / phone, learners label, status badge (New/Contacted/Closed); row details: message, note textarea + "Save note", buttons *Mark contacted*, *Close*, *Reopen* (shown by status), link *Create school* → `/super-admin/dashboard?name=<encoded school>`.

- [ ] **Step 1: Write failing e2e:**
  - `super-admin manages a demo request` — insert a request via `sql`; super-admin opens `/super-admin/demo-requests` → row with school visible; header nav shows `Demo requests (1)`; click *Mark contacted* → status "Contacted"; save note "Called, demo booked Tuesday" → reload shows it; *Create school* → dashboard name field has the school name.
  - `school admins cannot open demo requests` — admin visits `/super-admin/demo-requests` → redirected to `/admin/dashboard`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** PASS; full `npm run test:e2e` PASS.
- [ ] **Step 5:** Commit `feat: super-admin demo request management`.

---

### Task 6: Screenshots, docs and final checks

**Files:** Create `scripts/capture-screenshots.ts`, `public/screenshots/{parent-child,teacher-incident,admin-review,admin-students,teacher-classes}.png`. Modify `package.json` (script `screenshots`: `tsx scripts/capture-screenshots.ts`), `.env.example`, `README.md`, `docs/launch-checklist.md`.

**Interfaces:**
- Script uses `@playwright/test`'s `chromium` directly against `http://localhost:3100` (requires the dev server running — start it via the Claude preview or `npm run dev -- --port 3100` in your own terminal, never from automation on this machine), seed users from `tests/e2e/seed-ids.ts`, viewport 1280×800; captures the five pages listed; exits non-zero if any page shows a login form.
- Docs: `.env.example` adds the four optional vars; README "Product site" section (pages, env vars, `npm run screenshots`); launch checklist adds — Resend API key + verified sending domain, `DEMO_NOTIFY_EMAIL`, `EMAIL_FROM`, `NEXT_PUBLIC_CONTACT_EMAIL`, monthly demo-request retention SQL (spec §3.5), legal review of `/privacy` and `/terms`.

- [ ] **Step 1:** Write the script; run it once with the preview server up; confirm 5 PNGs exist and visually show the seed school (open each).
- [ ] **Step 2:** Verify home/security render real images (marketing spec still PASS).
- [ ] **Step 3:** Update docs.
- [ ] **Step 4:** Full verification: `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:db`, `npm run test:e2e`, `npx next build` (stop the preview first).
- [ ] **Step 5:** Commit `feat: product screenshots; docs: product site env and launch steps`.
