# Launch MVP — decisions and deferred items

Recorded during implementation of `docs/superpowers/plans/2026-10-10-eduflow-launch-mvp.md`. Each ruling is a decision taken on the owner's behalf, with what it costs if wrong.

## Rulings

- ### Rulings
- Ruling R1: Task 1 adds a Vitest alias mapping `server-only` to an empty stub module (`tests/unit/stubs/server-only.ts`) — Vitest has no react-server condition, so any tested module importing it would throw — cost if wrong: trivial; remove alias.
- Ruling R2: T4 triggers (`incidents_guard`, `profiles_guard`) treat a session as privileged when `auth.role() = 'service_role'` OR `current_user` is not `authenticated`/`anon` (i.e. postgres/supabase_admin running migrations, seed, test fixtures) — seed and fixtures must create incidents in every status; API callers are always `authenticated`/`anon` — cost if wrong: a non-API DB role could bypass the state machine; only DB superusers have such roles.
- Ruling R3: T3 gives admins an UPDATE policy on `incidents` (same school, status <> 'draft'); the T4 trigger restricts which transitions/columns admins may change. This satisfies spec §3 "update via review function" in substance (trigger is the review logic) — cost if wrong: reviewers expect an RPC; swapping to RPC is a contained change in T15.
- Ruling R4: T5 pgTAP creates the vault secret only if no secret named `link_code_pepper` exists (`where not exists (select 1 from vault.secrets where name='link_code_pepper')`) — seed already creates it — cost if wrong: none.
- Ruling R5: T6 seed uses fixed, documented UUIDs for every seed user, school, class and student (e.g. `00000000-0000-4000-8000-0000000000NN`), exported as constants from `tests/e2e/seed-ids.ts` — e2e helpers need them — cost if wrong: none.
- Ruling R6: `roleHome` lives in `src/lib/routing.ts` (created in T7, pure); `auth.ts` imports it; T7's `roleHome` tests go in `tests/unit/routing.test.ts`; T8 adds `decideRoute` there — keeps unit tests free of Next server imports — cost if wrong: none.
- Ruling R7: `proxy.ts` passes `role = null` to `decideRoute` when the profile is missing or not `active` — inactive users get sent to login, where T9 shows the inactive message — cost if wrong: an inactive user sees login instead of a dedicated page.
- Ruling R8: `escapeIlike` lives in pure `src/features/roster/search.ts`; `queries.ts` imports it — cost if wrong: none.
- Ruling R9: controller completed Task 1 Step 7 (.env.local) itself — environment-only, uncommitted, implementer was blocked by host disk — cost if wrong: none (file regenerable).
- Ruling R10: local dev/tests always start Supabase with the `-x` exclusion list above (disk constrained); CI (Task 17) uses a plain `supabase start` — cost if wrong: a feature needing storage/realtime would fail locally; none planned.
- Ruling R11: accept extra helper `teaches_class()` (avoids classes↔class_teachers policy recursion) and revoking TRUNCATE/REFERENCES/TRIGGER from anon/authenticated — cost if wrong: none.
- Ruling R12: teachers may read same-school staff emails (RLS can't hide columns; spec says "name/role") — staff contact info inside one school is low sensitivity — cost if wrong: add a staff_directory view later.
- Ruling R13: super_admin limited to SELECT+UPDATE on profiles (spec §2: only service role creates profiles) — sent back to implementer — cost if wrong: super-admin UI needing direct inserts would go through server actions anyway.
- Ruling R14: add self-read policy on profiles (`id = auth.uid()`) regardless of status, so sign-in can show the inactive message — cost if wrong: an inactive user can read their own name/email/role only.
- Ruling R15: parents keep seeing withdrawn children (guards_student does not filter status) — plan Task 12 test "withdraw keeps history … parent still sees child" — cost if wrong: one-line helper change.
- Ruling R2a: accept narrower privileged check `current_user not in ('authenticated','anon')` (drops JWT-claim disjunct, which any SQL session can forge via set_config) — real service-role requests run as current_user=service_role — cost if wrong: none found.
- Ruling R16: security definer functions run as owner and therefore bypass incident/profile guards — Task 5 functions must enforce their own authorization/transition rules (carry to T5) — cost if wrong: a T5 RPC could mutate guarded rows.
- Ruling R17: super_admin cannot change profile status via API; any super-admin deactivation goes through service-role server code — consistent with R13 — cost if wrong: small T11 addition.
- Ruling R18: accept extra immutables students.school_id / classes.school_id — cost if wrong: moving a student between schools needs a privileged path.
- Ruling R19: verify_link_code/redeem_link_code return NULL (never raise) on bad/revoked/rate-limited code or invalid parent, so failed attempts persist; Task 10 maps NULL or any error to 'Invalid or expired link code.' — spec says "raises a generic error"; user-visible behaviour identical — cost if wrong: none for users; callers must check null.
- Ruling R20: accept stricter parent_incidents (requires auth_role()='parent'), per-IP advisory lock, collision retry — cost if wrong: none.
- Ruling R21: withdrawing a student must also revoke their active link code (Task 12 withdrawStudent) — codes for withdrawn students otherwise still redeem — cost if wrong: parents could link to withdrawn students.
- Ruling R22: Colima runs at 2 CPU / 2.5 GiB; trend-intel containers stopped (not removed); never run dev server + Playwright + subagent work concurrently; implementers must NOT start `next dev` via Bash — use the Claude preview server or defer live checks to Playwright tasks; fallback if another crash: hosted Supabase dev project (user-approved) — cost if wrong: slower runs.
- Ruling R23: EduFlow dev + e2e run on port 3100 (port 3000 is the user's "MII website" dev server; Playwright reuseExistingServer would test the wrong app and auth email links would open it). Controller set NEXT_PUBLIC_SITE_URL=http://localhost:3100 in .env.local; Task 9 updates supabase/config.toml auth URLs, playwright.config.ts, .claude/launch.json-independent docs/README — cost if wrong: trivial port change.
- Task 9: Ruling R24: all auth emails (invite, recovery, signup confirmation) use custom templates in supabase/templates linking to `{{ .RedirectTo }}&token_hash=…&type=…`; /auth/callback calls verifyOtp (code exchange kept as fallback); latestEmailLink extracts the /auth/callback link instead of /auth/v1/verify — PKCE code links only work in the browser that started the flow and inviteUserByEmail has no PKCE verifier at all — cost if wrong: production Supabase must be given the same templates (add to launch checklist, Task 17).
- Task 9: Ruling R25: additional_redirect_urls = "http://localhost:3100/auth/callback**" (glob) so redirectTo can carry ?next= — cost if wrong: none locally; production allow-list needs the same pattern (launch checklist).
- Task 9: Ruling R26: setPassword signs the user out before returning the not-active error (deactivated user completing a reset is not left with a session); added e2e "deactivated user who resets password is not left signed in" — cost if wrong: none.
- Task 10: Ruling R27: e2e helpers generateCodeFor/countRows use `docker exec … psql` (via sql()) instead of host psql — psql is not installed on the host — cost if wrong: none (CI in Task 17 must provide the same container name or a DB_URL variant).
- Task 10: Ruling R28: "see the child's name" is asserted on /parent/add-child, which now lists linked children; the parent dashboard is rebuilt in Task 16 — cost if wrong: none.
- Task 10: Ruling R29: addChild relies on redeem_link_code's built-in same-school check instead of re-checking in the action (Task 5 enforces parent school = student school) — cost if wrong: none; DB is the authority.
- Task 10: Ruling R30: introduced `ActionFailure` type; fail/fromZodError/fromDbError return it and requireActionRole returns `Profile | ActionFailure` (the old `ActionResult<never>` union didn't narrow) — cost if wrong: none.
- Task 11: Ruling R31: createSchool inserts through the caller's session (RLS schools_super_admin_all) rather than the admin client — keeps authorization in the DB — cost if wrong: none.
- Task 11: Ruling R32: inviteStaff pre-checks profiles by email (admin client) to return 'A user with that email already exists.' before calling GoTrue; GoTrue email_exists maps to the same message — cost if wrong: none.
- Task 12: Ruling R33: student search uses a stored generated column students.search_text + one parameterised ILIKE (escapeIlike escapes \ % _ only) instead of building PostgREST .or() strings with , ( ) escaping — removes filter-injection surface — cost if wrong: brief's escape set differs; behaviour safer.
- Task 12: Ruling R34: added admin-only definer function link_code_status(p_student) → (last4, created_at) so the UI can show "•••• last4" (student_link_codes is unreadable by API roles) — cost if wrong: none.
- Task 12: Ruling R21 implemented as a DB trigger (students_revoke_codes_on_withdraw) rather than in withdrawStudent — holds for every write path — cost if wrong: none.
- Task 12: Ruling R35: escapeIlike lives in src/features/roster/search.ts (pure, per R8), not queries.ts — cost if wrong: none.
- Task 13: Ruling R36: "Add students" section open by default (checkboxes must be reachable without an extra click); teachers editor clears its status message when a new save starts (stale "Teachers saved." caused a race) — cost if wrong: none.
- Task 14: Ruling R37: incident form sends occurredAt as an ISO instant computed in the browser from datetime-local (server never interprets local time; Vercel runs UTC) — cost if wrong: none.
- Task 14: Ruling R38: added IncidentDetailView (staff-only read view, reused by Task 15) and TeacherIncidentActions — cost if wrong: none.
- Task 15: Ruling R39: audit actor names resolved with a second profiles query (audit_log.actor_id deliberately has no FK); unknown actors show "Former user", null actor "System" — cost if wrong: none.
- Task 16: Ruling R40: added definer function class_homeroom_name(p_class) (migration 0007 + pgTAP 060) so parents see their child's homeroom teacher name without any profiles read access (spec §5 child detail lists homeroom teacher) — cost if wrong: none.
- Task 16: Ruling R41: removed placeholder chrome (fake "Alex Sterling" profile card, payments/fundraising/observations links, inert notification buttons); ParentBottomNav replaced by shared BottomNav(items); src/types/index.ts deleted (unused, stale shapes) — cost if wrong: none.
- Polish: Ruling R42: removed fabricated testimonial ('Dr. Sarah Jenkins'), stock-photo avatars + '+4k Verified Parents Active', persona placeholder email and inert 'Remember device' checkbox from auth pages — misleading on a real school's site — cost if wrong: none (design copy can be re-added with real content).
- Task 17: Ruling R43: launch checklist recommends Supabase Pro + af-south-1/eu-west region and adds POPIA steps (school is in South Africa) — beyond spec §7 wording — cost if wrong: advice only.
- Final: Ruling R44: R24 kept but changed per I4 — email links go to /auth/confirm (a page with a Continue button; verifyOtp runs in a server action on POST); templates no longer use {{ .RedirectTo }} (fixes C2) and hard-code next per email type — cost if wrong: one extra click for users.
- Final: Ruling R45: test "open redirect with control characters" signs in as admin (teacher's password changed by earlier reset test); followEmailLink waits to leave /auth/confirm (confirm URL contains next=…) — test fixes only — cost if wrong: none.

## Deferred minor items (post-launch backlog)

- Task 1: minor (deferred): @types/node ^20→^24 and vitest ^5 bumped as install side effect
- Task 1: minor (deferred): package-lock.json regenerated (large churn)
- Task 1: minor (deferred): config.toml experimental.pgdelta enabled (stock); revisit if db diff misbehaves
- Task 1: minor (deferred): env.test.ts stub() redundant unstubAllEnvs
- Task 2: minor (deferred): no positive super_admin-null-school assertion; link_code_prefix check & enum labels untested
- Task 2: minor (deferred): classes unique (school_id,name,academic_year) allows dup names when academic_year NULL — consider NOT NULL or nulls not distinct
- Task 2: minor (deferred): audit_log.action/entity NOT NULL, link_code_attempts.succeeded default false (beyond spec; later writers must supply)
- Task 3: minor (deferred): write-path coverage gaps (admin cross-school inserts on students/class_teachers/guardianships, admin incident update positive/cross-school, parent classes select, teacher/parent schools select)
- Task 3: minor (deferred): helper booleans callable on arbitrary UUIDs (negligible)
- Task 4: minor (deferred): admin-cannot-change-super_admin branch untested; class_teachers not re-checked on teacher role change (server role-change code must clean up); student.reactivated label for any non-withdrawn status change
- Task 5: minor (deferred): link_code_attempts retention job; withdrawn-student redemption → R21 (T12)
- Task 6: minor (deferred): create-super-admin rollback deleteUser result unchecked; 020 super_admin-all-schools count lacks a floor assertion; seed not idempotent (fresh reset only, as documented)
- Task 7: minor (deferred): auth.ts duplicated user→profile lookup; profile query errors swallowed (fails closed to ?error=inactive) — log them; fromZodError message "Please check the highlighted fields." (implementer wording)
- Task 8: minor (deferred): requireRole redirects to /auth/login without next (fallback path); no trailing-slash auth path test
- Final: minor (deferred): signup reveals whether an email is registered (with a valid code)
- Final: minor (deferred): admin's review note hidden after teacher reopens (draft)
- Final: minor (deferred): homeroom teacher keeps class access after removal from class-teachers editor (UI doesn't explain)
- Final: minor (deferred): withdrawn incidents cannot be corrected and re-shared
- Final: minor (deferred): no super-admin path to reactivate a deactivated school admin
- Final: minor (deferred): proxy does 2 Supabase round trips per request (perf)
- Final: minor (deferred): auth.ts swallows profile query errors
