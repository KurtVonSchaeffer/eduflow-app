# EduFlow Product Site — Design

**Date:** 2026-10-24
**Status:** Approved in brainstorming; awaiting written-spec review
**Branch:** `feat/marketing-site` (based on `feat/launch-mvp`, PR #2)

## 1. Context and goals

EduFlow is a multi-school product (super-admin onboards schools; Saint Jude's Academy is the first). The app's current home page (`src/app/page.tsx`) is a Saint Jude's–branded portal picker, which does not fit a multi-school product.

**Goal:** a public product site, inside the same Next.js app, that explains EduFlow to South African schools and turns visits into **demo requests**.

**Success criteria**

- A principal or school administrator understands what EduFlow does for each role in under two minutes on the home page.
- They can request a demo in under a minute; the request is stored and the owner is emailed.
- Every claim on the site matches something the app actually does today.
- Existing users reach the app from any public page ("Sign in" / "Go to dashboard").

### Decisions (from the user)

| Topic | Decision |
|---|---|
| Audience | Sell EduFlow to many schools (product site, not a single school's site) |
| Location | Public pages of this app, same domain and design system |
| Conversion | Request a demo (owner onboards schools manually with existing super-admin tools) |
| Demo requests | Stored in the app (super-admin list) **and** emailed to the owner |
| Pricing | Not shown; "Request a demo" only |
| Student portal | None |
| Structure | Home + Security & POPIA + Request a demo + Privacy + Terms |

### Assumptions (confirmed by the user)

1. Audience: principals, deputies and office staff at South African (mostly independent) primary and high schools; South African English; POPIA referenced.
2. Product name stays **EduFlow**.
3. Visual style reuses the app's fonts (Inter, Manrope via `next/font`), colour tokens and component classes.
4. Selling points are only what exists: link-code parent onboarding, admin-reviewed teacher observations, per-family visibility, per-school data isolation, audit log.

### Content rules

- **No fabricated content:** no testimonials, customer logos, user counts, ratings, awards or certifications. No stock photos of people.
- Screenshots come from the real app with the **seed (fictional) data** only.
- Security statements describe implemented controls only (§2.2); no compliance certifications are claimed.

### Out of scope

Pricing pages, online signup/billing, blog/CMS, analytics/tracking scripts, cookie banner (no non-essential cookies are set), student portal, multi-language content.

## 2. Pages

All public pages share `src/app/(marketing)/layout.tsx`:

- **Header:** EduFlow logo (link `/`); links *How it works* (`/#how-it-works`), *Security & POPIA* (`/security`); **Sign in** (`/auth/login`) — or **Go to dashboard** (`roleHome(role)`) when a signed-in active profile exists; primary button **Request a demo** (`/demo`). Mobile: links collapse into a menu button.
- **Footer:** Privacy (`/privacy`), Terms (`/terms`), contact email from `NEXT_PUBLIC_CONTACT_EMAIL`, "© {current year} EduFlow".
- Each page exports Next `metadata` (title, description, Open Graph title/description).

The proxy treats these paths as public (they match no portal prefix — no change to `decideRoute`). `src/app/page.tsx` is replaced by the marketing home (moved into the route group).

### 2.1 Home `/`

1. **Hero** — headline: "School-to-home communication your staff can trust." Sub-line: "EduFlow connects your office, teachers and parents — with every update reviewed before it reaches a family." Buttons: Request a demo, Sign in. Screenshot: parent child page.
2. **The problem** — three short points: notes home get lost; class WhatsApp groups mix every family together; teachers worry about what reaches parents.
3. **How it works** (`id="how-it-works"`) — four role cards, each with a screenshot:
   - *School office* — class lists, staff invites by email, a one-time parent link code per learner.
   - *Teachers* — log incidents and positive observations for their own classes only.
   - *Administrators* — review every entry and write the wording parents see, or send it back.
   - *Parents* — sign up with their child's code and see only their own children's updates.
4. **The review step** — explains staff-only notes vs. approved parent summary; screenshot of the admin review panel.
5. **Privacy built in** — four bullets from §2.2 with a link to `/security`.
6. **Closing CTA** — "See EduFlow with your school's setup." → Request a demo.

### 2.2 Security & POPIA `/security`

Plain-language sections, each stating only implemented controls:

- **Each school's data is separate** — enforced by database row-level security on every table, not only in the app.
- **Access by role** — teachers see only classes they're assigned to; parents see only children linked to them; staff accounts are invitation-only.
- **Staff notes stay internal** — parents only ever receive the summary an administrator approves.
- **Parent linking** — one-time link codes, stored only as hashes, rate-limited, revocable; withdrawing a learner revokes their code.
- **Accounts** — email confirmation for parents, password reset by email, deactivation takes effect immediately.
- **Audit log** — key actions (approvals, link-code changes, guardian changes, status changes) are recorded and cannot be edited.
- **Hosting** — application on Vercel, database and authentication on Supabase; region chosen per deployment (stated generically, no specific region claimed).
- **POPIA** — the school is the responsible party; EduFlow acts as an operator processing learner and parent information on the school's instructions; how EduFlow supports access/correction requests (administrators can correct records; contact email for requests). No certification claims.

### 2.3 Request a demo `/demo`

Left: short pitch ("30-minute walkthrough with your school's classes in mind"). Right: `DemoRequestForm`.

Fields (labels → names):

| Label | Name | Rules |
|---|---|---|
| Your name | `fullName` | required, 2–100 |
| Your role | `role` | required, 2–80 (free text, placeholder "Principal, Deputy, Bursar…") |
| School | `schoolName` | required, 2–150 |
| Work email | `email` | required, email, lowercased |
| Phone | `phone` | optional, 7–20 chars of `+0-9 ()-` |
| Number of learners | `learnerBand` | required, one of `under_200`, `200_500`, `500_1000`, `over_1000` |
| Anything we should know? | `message` | optional, ≤ 2000 |
| Consent checkbox | `consent` | required; label "I agree that EduFlow may use these details to contact me about a demo, as described in the privacy policy." (link) |
| (hidden honeypot) | `website` | must be empty |

Success state replaces the form: "Thanks — we'll be in touch within two working days."

### 2.4 Privacy `/privacy` and Terms `/terms`

Starter drafts in plain language, each beginning with a visible notice: **"Draft — to be reviewed by a legal adviser before launch."** Privacy covers: who EduFlow is (operator for schools; responsible party for demo-request data), what the demo form collects and why, retention (closed demo requests deleted after 12 months), sharing (Supabase, Vercel, email provider as sub-processors), rights and contact email. Terms covers: service description, acceptable use, school responsibilities for the data they enter, availability, liability limits (draft), governing law South Africa.

## 3. Demo requests

### 3.1 Data

Migration `supabase/migrations/20261024000001_demo_requests.sql`:

```
enum learner_band: under_200, 200_500, 500_1000, over_1000
enum demo_request_status: new, contacted, closed
table demo_requests:
  id uuid pk, full_name text, role text, school_name text, email text, phone text null,
  learner_band learner_band, message text null, consented_at timestamptz not null,
  status demo_request_status default 'new', internal_note text null,
  ip_hash text not null, created_at timestamptz default now(), updated_at timestamptz default now()
```

- RLS enabled; policies: `super_admin` SELECT and UPDATE only (UPDATE limited by column grants to `status`, `internal_note`). No policy for any other role; `anon`/`authenticated` have no INSERT.
- `updated_at` trigger (reuse `set_updated_at`).
- Inserts happen only from the server action via the service-role client after validation.

### 3.2 Server action `submitDemoRequest(prev, form): Promise<ActionResult<null>>`

`src/features/demo-requests/actions.ts`:

1. Parse with `demoRequestSchema` (Zod, rules in §2.3). Validation errors → field errors.
2. Honeypot `website` non-empty → return `ok(null)` without saving (bots see success).
3. Rate limit (admin client): ≥ 3 requests from the same `hashIp(headers)` in the last 60 minutes, or ≥ 50 requests overall in the last 60 minutes → `fail("We've received several requests already. Please try again later or email us.")`.
4. Insert row (`consented_at = now()`).
5. Notify by email (§3.3). Email failure is logged and does not change the result.
6. Return `ok(null)`.

### 3.3 Email notification

`src/lib/email.ts` → `sendEmail({ to, subject, text }): Promise<{ ok: boolean }>` posting to the Resend HTTP API (`https://api.resend.com/emails`) with `RESEND_API_KEY`. If `RESEND_API_KEY`, `DEMO_NOTIFY_EMAIL` or `EMAIL_FROM` is unset, it logs "email not configured" and returns `{ ok: false }` (local/dev/test behaviour). Message: subject "New demo request: {schoolName}", plain-text body with all fields and a link to `{SITE_URL}/super-admin/demo-requests`.

Env vars added to `src/lib/env.ts` as **optional** (`RESEND_API_KEY`, `DEMO_NOTIFY_EMAIL`, `EMAIL_FROM`) and `NEXT_PUBLIC_CONTACT_EMAIL` (optional; footer hides the email line when unset); `.env.example` and the launch checklist updated.

### 3.4 Super-admin view

- Nav: super-admin header gains **Demo requests** (with count of `new`).
- `/super-admin/demo-requests`: table newest first — date, school, name/role, email/phone, learners, status; row expands to message and internal note editor; actions: *Mark contacted*, *Close*, *Reopen*, save note (`updateDemoRequest(id, { status?, internalNote? })` via the user's session — RLS enforces super-admin). *Create school* links to `/super-admin/dashboard?name=<schoolName>` and the create-school form pre-fills its name from that query parameter.

### 3.5 Retention

Launch checklist gains a monthly SQL step: `delete from public.demo_requests where status = 'closed' and updated_at < now() - interval '12 months';`

## 4. Screenshots

`scripts/capture-screenshots.ts` (Playwright, run manually with the dev server on 3100 and the seed loaded): signs in as seed users and captures — parent child page, teacher incident form, admin review panel, admin students list, teacher class list — at 1280×800 into `public/screenshots/*.png`. Images use `next/image` with descriptive `alt` text. The script is not part of CI.

## 5. Testing

- **pgTAP** `supabase/tests/database/080-demo-requests.test.sql`: super-admin can select and update status/note; super-admin cannot update other columns; admin, teacher, parent see 0 rows; `anon` and `authenticated` cannot insert.
- **Vitest**: `demoRequestSchema` (required fields, email lowercasing, learner band enum, phone pattern, consent required, honeypot handling helper); `sendEmail` returns `{ ok: false }` without env and does not call `fetch`.
- **Playwright** `tests/e2e/marketing.spec.ts`:
  - visitor submits a demo request → thank-you shown → row exists (SQL) → super-admin sees it in `/super-admin/demo-requests` and can mark it contacted;
  - honeypot filled → thank-you shown, no row saved;
  - 4th request from the same client within the hour → friendly limit message;
  - every header/footer link on each public page returns 200, no `href="#"`;
  - signed-in admin visiting `/` sees "Go to dashboard" linking to `/admin/dashboard`;
  - consent unchecked → field error, no row.
- Existing suites stay green (the old portal-picker home page is removed; no test depends on it).
