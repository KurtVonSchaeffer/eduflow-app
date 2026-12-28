import { test, expect, type Page } from "@playwright/test";
import { SEED } from "./seed-ids";
import { login, resetDb, sql } from "./helpers";

test.beforeAll(() => resetDb());

/** Insert a submitted incident for a class-1 student reported by `teacher`, as postgres (fixture). */
function submittedIncident(title: string): string {
  return sql(`insert into public.incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, status)
    values ('${SEED.school}', '${SEED.students[1].id}', '${SEED.users.teacher}', 'behavioural', 'low', '${title}',
            'Staff-only description for ${title}.', now() - interval '1 hour', 'submitted') returning id;`);
}

async function asAdmin(page: Page) {
  await login(page, SEED.emails.admin);
  await expect(page).toHaveURL(/\/admin\/dashboard/);
}

async function awaitingCount(page: Page) {
  await page.goto("/admin/dashboard");
  return Number(await page.getByTestId("awaiting-review").textContent());
}

test("admin approves with edited summary", async ({ page }) => {
  await asAdmin(page);
  const before = await awaitingCount(page);
  await page.goto("/admin/incidents");
  await page.getByRole("listitem").getByRole("link").filter({ hasText: "Awaiting review" }).first().click();
  await expect(page).toHaveURL(/\/admin\/incidents\/[0-9a-f-]{36}$/);
  await page.waitForLoadState("networkidle");
  const summary = page.locator('textarea[name="parentSummary"]');
  await expect(summary).toHaveValue(""); // never pre-filled with the staff-only description
  await summary.fill("Your child found this morning difficult; we talked it through calmly together.");
  await page.getByRole("button", { name: /approve and share/i }).click();
  await expect(page.getByText("Shared with parents", { exact: true })).toBeVisible();
  await expect(page.getByText("we talked it through calmly together")).toBeVisible();
  expect(await awaitingCount(page)).toBe(before - 1);
});

test("admin rejects with note", async ({ page, browser }) => {
  const id = submittedIncident("Needs more detail");
  await asAdmin(page);
  await page.goto(`/admin/incidents/${id}`);
  await page.waitForLoadState("networkidle");
  await page.locator('textarea[name="reviewNote"]').fill("Please add who was involved and where it happened.");
  await page.getByRole("button", { name: /request changes/i }).click();
  await expect(page.getByText("Changes requested", { exact: true })).toBeVisible();

  const teacher = await browser.newPage();
  await login(teacher, SEED.emails.teacher);
  await expect(teacher).toHaveURL(/\/teacher\/dashboard/);
  await teacher.goto(`/teacher/incidents/${id}`);
  // Exact: "Earlier wording" lower down repeats it after "Note: ".
  await expect(teacher.getByText("Please add who was involved and where it happened.", { exact: true })).toBeVisible();
  await teacher.close();
});

test("blank summary refused", async ({ page }) => {
  const id = submittedIncident("Blank summary attempt");
  await asAdmin(page);
  await page.goto(`/admin/incidents/${id}`);
  await page.waitForLoadState("networkidle");
  await page.locator('textarea[name="parentSummary"]').fill("     ");
  await page.getByRole("button", { name: /approve and share/i }).click();
  await expect(page.getByText(/summary parents will see/i)).toBeVisible();
  expect(sql(`select status from public.incidents where id = '${id}';`)).toBe("submitted");
});

test("audit log lists approval", async ({ page }) => {
  await asAdmin(page);
  await page.goto("/admin/audit");
  const row = page.getByRole("row").filter({ hasText: /incident approved/i }).first();
  await expect(row).toContainText("Ada Admin");
});

test("withdraw hides from parent", async ({ page }) => {
  await asAdmin(page);
  await page.goto(`/admin/incidents/${SEED.incidents.approved}`);
  await page.waitForLoadState("networkidle");
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: /withdraw from parents/i }).click();
  await expect(page.getByText("Withdrawn", { exact: true })).toBeVisible();
  expect(sql(`select status from public.incidents where id = '${SEED.incidents.approved}';`)).toBe("withdrawn");
});
