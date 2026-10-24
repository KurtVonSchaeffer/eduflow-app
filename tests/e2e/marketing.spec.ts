import { test, expect } from "@playwright/test";
import { SEED } from "./seed-ids";
import { login, resetDb, sql } from "./helpers";

test.beforeAll(() => resetDb());

test("home explains EduFlow", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "School-to-home communication your staff can trust." })).toBeVisible();
  for (const role of ["School office", "Teachers", "Administrators", "Parents"]) {
    await expect(page.getByRole("heading", { name: role, exact: true })).toBeVisible();
  }
});

test("no dead links on public pages", async ({ page }) => {
  const checked = new Set<string>();
  for (const path of ["/", "/security", "/privacy", "/terms"]) {
    await page.goto(path);
    const hrefs = await page.locator("header a[href], footer a[href]").evaluateAll((as) => as.map((a) => a.getAttribute("href")!));
    expect(hrefs.length, path).toBeGreaterThan(0);
    expect(hrefs, path).not.toContain("#");
    for (const href of hrefs.filter((h) => h.startsWith("/") && !checked.has(h.split("#")[0]))) {
      checked.add(href.split("#")[0]);
      const res = await page.request.get(href.split("#")[0]);
      expect(res.status(), href).toBe(200);
    }
  }
});

test("legal pages are marked as drafts", async ({ page }) => {
  for (const path of ["/privacy", "/terms"]) {
    await page.goto(path);
    await expect(page.getByText("Draft — to be reviewed by a legal adviser before launch.")).toBeVisible();
  }
});

test("signed-in admin sees Go to dashboard", async ({ page }) => {
  await login(page, SEED.emails.admin);
  await expect(page).toHaveURL(/\/admin\/dashboard/);
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Go to dashboard" })).toHaveAttribute("href", "/admin/dashboard");
});

test("deactivated user sees Sign in", async ({ page }) => {
  await login(page, SEED.emails.teacher2);
  await expect(page).toHaveURL(/\/teacher\/dashboard/);
  sql(`update public.profiles set status = 'deactivated' where email = '${SEED.emails.teacher2}';`);
  await page.goto("/");
  await expect(page.getByRole("banner").getByRole("link", { name: "Sign in" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Go to dashboard" })).toHaveCount(0);
});

test("mobile menu opens", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await page.getByRole("button", { name: "Menu" }).click();
  await expect(page.getByRole("banner").getByRole("link", { name: "Security & POPIA" })).toBeVisible();
});
