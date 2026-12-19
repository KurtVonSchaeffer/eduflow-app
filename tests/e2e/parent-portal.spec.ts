import { test, expect, type Page } from "@playwright/test";
import { SEED } from "./seed-ids";
import { login, resetDb, sql } from "./helpers";

test.beforeAll(() => resetDb());

const child = SEED.students[0]; // guarded by `parent`

async function asParent(page: Page, email: string = SEED.emails.parent) {
  await login(page, email);
  await expect(page).toHaveURL(/\/parent\/dashboard/);
}

test("parent sees only approved parent summary", async ({ page }) => {
  const summary = sql(`select parent_summary from public.incidents where id = '${SEED.incidents.approved}';`);
  const description = sql(`select description from public.incidents where id = '${SEED.incidents.approved}';`);
  const draftTitle = sql(`select title from public.incidents where id = '${SEED.incidents.draft}';`);
  await asParent(page);
  await page.getByRole("link", { name: new RegExp(sql(`select first_name from public.students where id = '${child.id}';`)) }).first().click();
  await expect(page).toHaveURL(new RegExp(`/parent/children/${child.id}$`));
  await expect(page.getByText(summary)).toBeVisible();
  await expect(page.getByText(description)).toHaveCount(0);
  await expect(page.getByText(draftTitle)).toHaveCount(0);
  await expect(page.getByText(/Tom Teacher/)).toBeVisible(); // homeroom teacher of class 1
});

test("other parent cannot see child", async ({ page }) => {
  await asParent(page, SEED.emails.parent2);
  await page.goto(`/parent/children/${child.id}`);
  await expect(page.getByText(/could not be found/i)).toBeVisible();
});

test("withdrawn incident disappears", async ({ page }) => {
  const summary = sql(`select parent_summary from public.incidents where id = '${SEED.incidents.approved}';`);
  sql(`update public.incidents set status = 'withdrawn' where id = '${SEED.incidents.approved}';`);
  await asParent(page);
  await page.goto(`/parent/children/${child.id}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText(summary)).toHaveCount(0);
});

for (const [role, email, home] of [
  ["admin", SEED.emails.admin, "/admin/dashboard"],
  ["teacher", SEED.emails.teacher, "/teacher/dashboard"],
  ["parent", SEED.emails.parent, "/parent/dashboard"],
  ["super-admin", SEED.emails.superAdmin, "/super-admin/dashboard"],
] as const) {
  test(`no dead links: ${role}`, async ({ page }) => {
    await login(page, email);
    await expect(page).toHaveURL(new RegExp(home));
    const hrefs = await page.locator("header a[href], nav a[href], aside a[href]").evaluateAll((as) =>
      [...new Set(as.map((a) => a.getAttribute("href")!))],
    );
    expect(hrefs.length).toBeGreaterThan(0);
    expect(hrefs).not.toContain("#");
    for (const href of hrefs) {
      const res = await page.goto(href);
      expect(res?.status(), href).toBe(200);
    }
  });
}

test("a withdrawn learner disappears from their parent's portal", async ({ page }) => {
  const learner = SEED.guardianships.parent2;
  sql(`update public.students set status = 'withdrawn' where id = '${learner}';`);
  await login(page, SEED.emails.parent2);
  await expect(page.getByRole("heading", { name: "No children linked yet" })).toBeVisible();
  await page.goto(`/parent/children/${learner}`);
  await expect(page.getByText(/could not be found/i)).toBeVisible();
  sql(`update public.students set status = 'active' where id = '${learner}';`);
});

test("a parent with no linked children sees an empty state with Add a child", async ({ page }) => {
  sql(`delete from public.guardianships where parent_id = '${SEED.users.parent2}';`);
  await login(page, SEED.emails.parent2);
  await expect(page).toHaveURL(/\/parent\/dashboard/);
  await expect(page.getByRole("heading", { name: "No children linked yet" })).toBeVisible();
  await expect(page.getByRole("main").getByRole("link", { name: "Add a child" })).toHaveAttribute("href", "/parent/add-child");
});
