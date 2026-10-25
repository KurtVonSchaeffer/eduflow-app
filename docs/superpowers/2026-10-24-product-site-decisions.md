# Product site — decisions and deferred items

Recorded while implementing `docs/superpowers/plans/2026-10-24-eduflow-marketing-site.md`.

## Rulings

- Task 2: Ruling M1: submitDemoRequest calls sendEmail only when emailEnv() is configured (the recipient comes from env); unconfigured is silent in the action, sendEmail itself warns if ever called without env — cost if wrong: no log line locally.
- Task 3: Ruling M2: added shared LegalPage component (draft notice + typography) for /privacy and /terms — not in File Map — cost if wrong: none.
- Task 5: Ruling M3: full e2e suite run once at Task 6 step 4 instead of also at Task 5 step 4 (each full run ~20 min on this 8 GB machine); marketing spec 13/13 GREEN here — cost if wrong: a regression surfaces one task later.
- Task 6: Ruling M4: screenshot script hides the Next.js dev badge (nextjs-portal) via an injected style so it never appears on the site — cost if wrong: none.
- Final: Ruling M5: security copy now discloses platform-administrator access rather than narrowing super_admin RLS (narrowing is a product decision for the owner) — cost if wrong: owner may prefer to restrict super-admin reads later.

## Deferred minor items (post-launch backlog)

- Final: minor (deferred): marketing layout getProfile makes all public pages dynamic (consider client island for Sign in/Go to dashboard)
- Final: minor (deferred): Screenshot uses fs.existsSync at runtime; switch to static imports; teacher-classes.png unused
- Final: minor (deferred): updateDemoRequest lacks runtime input validation (super-admin only)
- Final: minor (deferred): root layout fallback description is stale marketing fluff

## Verification

- Unit 56, pgTAP 263, Playwright 60 (16 product site), lint/typecheck clean, `next build` passes.
