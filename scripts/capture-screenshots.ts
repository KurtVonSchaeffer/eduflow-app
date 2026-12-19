/**
 * Captures real EduFlow screens (seed data, fictional names) for the product site.
 * Needs: local Supabase with a fresh seed (`supabase db reset`) and the dev server on http://localhost:3100.
 * Usage: npm run screenshots
 */
import { chromium, type Page } from "@playwright/test";
import { enterTwoFactorCode } from "../tests/e2e/helpers";
import { SEED, SEED_PASSWORD } from "../tests/e2e/seed-ids";

const BASE = process.env.SCREENSHOT_BASE_URL ?? "http://localhost:3100";

const SHOTS: Array<{ file: string; email: string; path: string }> = [
  { file: "parent-child", email: SEED.emails.parent, path: `/parent/children/${SEED.students[0].id}` },
  { file: "teacher-incident", email: SEED.emails.teacher, path: "/teacher/incidents/new" },
  { file: "teacher-classes", email: SEED.emails.teacher, path: `/teacher/classes/${SEED.classes[0]}` },
  { file: "admin-review", email: SEED.emails.admin, path: `/admin/incidents/${SEED.incidents.submitted}` },
  { file: "admin-students", email: SEED.emails.admin, path: "/admin/students" },
];

async function signIn(page: Page, email: string) {
  await page.goto(`${BASE}/auth/login`);
  await page.waitForLoadState("networkidle");
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(SEED_PASSWORD);
  await page.getByRole("button", { name: /sign in/i }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/auth/login"), { timeout: 30_000 });
  if (email === SEED.emails.admin) await enterTwoFactorCode(page);
}

async function main() {
  const browser = await chromium.launch();
  try {
    for (const shot of SHOTS) {
      const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
      const page = await context.newPage();
      await signIn(page, shot.email);
      await page.goto(`${BASE}${shot.path}`);
      await page.waitForLoadState("networkidle");
      if (await page.locator('input[name="password"]').count()) throw new Error(`${shot.file}: landed on a login form`);
      // Hide the Next.js development badge so it never appears on the marketing site.
      await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
      await page.screenshot({ path: `public/screenshots/${shot.file}.png` });
      console.log(`captured public/screenshots/${shot.file}.png`);
      await context.close();
    }
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
