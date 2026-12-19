import { test, expect, type Page } from "@playwright/test";
import { SEED } from "./seed-ids";
import { login, resetDb, sql, studentFirstName } from "./helpers";

const CODE = /^SJA-[A-HJ-NP-Z2-9]{3}-[A-HJ-NP-Z2-9]{3}$/;

test.beforeAll(() => resetDb());

async function asAdmin(page: Page) {
  await login(page, SEED.emails.admin);
  await expect(page).toHaveURL(/\/admin\/dashboard/);
}

async function openStudent(page: Page, admissionNumber: string) {
  await page.goto(`/admin/students?q=${encodeURIComponent(admissionNumber)}`);
  await page.getByRole("row").filter({ hasText: admissionNumber }).getByRole("link").first().click();
  await expect(page).toHaveURL(/\/admin\/students\/[0-9a-f-]{36}$/);
  await page.waitForLoadState("networkidle");
}

async function fillStudent(page: Page, v: { first: string; last: string; admission: string }) {
  await page.goto("/admin/students/new");
  await page.waitForLoadState("networkidle");
  await page.locator('input[name="firstName"]').fill(v.first);
  await page.locator('input[name="lastName"]').fill(v.last);
  await page.locator('input[name="admissionNumber"]').fill(v.admission);
  await page.getByRole("button", { name: /save student/i }).click();
}

test("admin creates student and generates code", async ({ page }) => {
  await asAdmin(page);
  await fillStudent(page, { first: "Kofi", last: "Boateng", admission: "sja-500" });
  await expect(page).toHaveURL(/\/admin\/students\/[0-9a-f-]{36}$/);
  await expect(page.getByText("SJA-500")).toBeVisible();

  await page.getByRole("button", { name: /generate link code/i }).click();
  const codeEl = page.getByTestId("link-code");
  await expect(codeEl).toHaveText(CODE);
  const code = (await codeEl.textContent())!.trim();
  await expect(page.getByText(/won.t be shown again/i)).toBeVisible();

  await page.reload();
  await expect(page.getByTestId("link-code")).toHaveCount(0);
  await expect(page.getByText(`•••• ${code.replace(/-/g, "").slice(-4)}`)).toBeVisible();
  await expect(page.getByRole("button", { name: /regenerate/i })).toBeVisible();
});

test("duplicate admission number shows friendly error", async ({ page }) => {
  await asAdmin(page);
  await fillStudent(page, { first: "Dup", last: "Licate", admission: "SJA-001" });
  await expect(page.getByText("That already exists.")).toBeVisible();
});

test("withdraw keeps history", async ({ page, browser }) => {
  const admission = SEED.students[7].admissionNumber; // guarded by parent2
  const name = studentFirstName(admission);
  await asAdmin(page);
  await openStudent(page, admission);
  await page.getByRole("button", { name: /^withdraw/i }).click();
  await expect(page.getByText("Withdrawn", { exact: true })).toBeVisible();

  await page.goto("/admin/students");
  await expect(page.getByRole("row").filter({ hasText: admission })).toHaveCount(0);
  await page.goto("/admin/students?status=withdrawn");
  await expect(page.getByRole("row").filter({ hasText: admission })).toHaveCount(1);

  const parent = await browser.newPage();
  await login(parent, SEED.emails.parent2);
  await expect(parent).toHaveURL(/\/parent\/dashboard/);
  // The admin keeps the record; the parent loses access to a withdrawn learner.
  await parent.goto("/parent/add-child");
  await expect(parent.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(parent.getByText(name)).toHaveCount(0);
  await parent.close();
});

test("unlink guardian", async ({ page, browser }) => {
  const admission = SEED.students[0].admissionNumber; // guarded by parent
  const name = studentFirstName(admission);
  await asAdmin(page);
  await openStudent(page, admission);
  const guardianRow = page.getByRole("listitem").filter({ hasText: SEED.emails.parent });
  await guardianRow.getByRole("button", { name: /unlink/i }).click();
  await expect(page.getByRole("listitem").filter({ hasText: SEED.emails.parent })).toHaveCount(0);

  const parent = await browser.newPage();
  await login(parent, SEED.emails.parent);
  await expect(parent).toHaveURL(/\/parent\/dashboard/);
  await parent.goto("/parent/add-child");
  await expect(parent.getByText(name)).toHaveCount(0);
  await parent.close();
});

test("malformed ids show not found instead of crashing", async ({ page }) => {
  await asAdmin(page);
  for (const path of ["/admin/students/not-a-uuid", "/admin/classes/123", "/admin/incidents/x"]) {
    await page.goto(path);
    await expect(page.getByText(/could not be found/i), path).toBeVisible();
  }
});

test("a school with no active learners shows an empty state", async ({ page }) => {
  sql(`update public.students set status = 'withdrawn' where school_id = '${SEED.school}';`);
  await login(page, SEED.emails.admin);
  await expect(page).toHaveURL(/\/admin\/dashboard/);
  await page.goto("/admin/students");
  await expect(page.getByRole("heading", { name: "No learners yet" })).toBeVisible();
  await expect(page.getByRole("main").getByRole("link", { name: "Add a learner" })).toHaveAttribute("href", "/admin/students/new");
});
