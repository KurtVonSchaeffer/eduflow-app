import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";
import { SEED } from "./seed-ids";
import { login, resetDb } from "./helpers";

test.beforeAll(() => resetDb());

async function expectNoSeriousViolations(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  const serious = violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => ({ id: v.id, help: v.help, targets: v.nodes.map((n) => n.target.join(" ")) }));
  expect(serious, path).toEqual([]);
}

for (const path of ["/", "/security", "/demo", "/auth/login"]) {
  test(`public page ${path} has no serious accessibility violations`, async ({ page }) => {
    await expectNoSeriousViolations(page, path);
  });
}

const PORTALS: Array<[string, string, string]> = [
  ["admin", SEED.emails.admin, "/admin/dashboard"],
  ["teacher", SEED.emails.teacher, "/teacher/dashboard"],
  ["parent", SEED.emails.parent, "/parent/dashboard"],
  ["super-admin", SEED.emails.superAdmin, "/super-admin/dashboard"],
];

for (const [role, email, path] of PORTALS) {
  test(`${role} dashboard has no serious accessibility violations`, async ({ page }) => {
    await login(page, email);
    await expect(page).toHaveURL(new RegExp(path));
    await expectNoSeriousViolations(page, path);
  });
}
