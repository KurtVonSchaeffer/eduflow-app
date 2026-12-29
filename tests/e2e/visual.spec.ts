import { test, expect } from "@playwright/test";
import { SEED } from "./seed-ids";
import { login, resetDb } from "./helpers";

test.beforeAll(() => resetDb());

const VIEWPORTS = [
  { width: 320, height: 640 },
  { width: 375, height: 812 },
  { width: 1280, height: 800 },
];

/** [signed-in email or null, routes]. One dashboard and one detail page per role. */
const ROUTES: Array<[string | null, string[]]> = [
  [null, ["/", "/security", "/demo", "/privacy", "/terms", "/auth/login"]],
  [SEED.emails.admin, ["/admin/dashboard", `/admin/students/${SEED.students[0].id}`, "/admin/settings", "/admin/grades", "/admin/privacy", "/admin/slips", "/admin/fees", "/admin/fees/structure"]],
  [SEED.emails.teacher, ["/teacher/dashboard", `/teacher/incidents/${SEED.incidents.draft}`, `/teacher/students/${SEED.students[0].id}`, "/teacher/settings"]],
  [SEED.emails.parent, ["/parent/dashboard", `/parent/children/${SEED.students[0].id}`, `/parent/children/${SEED.students[0].id}/data`, "/parent/settings"]],
  [SEED.emails.superAdmin, ["/super-admin/dashboard", `/super-admin/schools/${SEED.school}`]],
];

for (const viewport of VIEWPORTS) {
  for (const [email, paths] of ROUTES) {
    test(`${email ?? "public"} pages fit ${viewport.width}px`, async ({ page }, testInfo) => {
      await page.setViewportSize(viewport);
      if (email) {
        await login(page, email);
        await page.waitForURL((u) => !u.pathname.startsWith("/auth/login"));
      }
      for (const path of paths) {
        await page.goto(path);
        await page.waitForLoadState("networkidle");
        const { scrollWidth, clientWidth, offenders } = await page.evaluate(() => {
          const clientWidth = document.documentElement.clientWidth;
          // Name the outermost elements that stick out, so a failure says what to fix.
          const offenders: string[] = [];
          const reported: Element[] = [];
          for (const el of document.body.querySelectorAll("*")) {
            if (offenders.length === 5) break;
            const right = el.getBoundingClientRect().right;
            if (right <= clientWidth + 1 || reported.some((r) => r.contains(el))) continue;
            reported.push(el);
            offenders.push(`${el.tagName.toLowerCase()}.${String(el.getAttribute("class") ?? "").slice(0, 80)} (right ${Math.round(right)})`);
          }
          return { scrollWidth: document.documentElement.scrollWidth, clientWidth, offenders };
        });
        expect(scrollWidth, `${path} at ${viewport.width}px; too wide: ${offenders.join(" | ")}`).toBeLessThanOrEqual(clientWidth);
        await testInfo.attach(`${path.replaceAll("/", "_") || "home"}-${viewport.width}`, {
          body: await page.screenshot({ fullPage: true }),
          contentType: "image/png",
        });
      }
    });
  }
}
