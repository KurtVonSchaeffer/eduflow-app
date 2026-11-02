import { test, expect, type Page } from "@playwright/test";
import { SEED } from "./seed-ids";
import { dumpOnFailure, followEmailLink, login, resetDb, sql } from "./helpers";

// DEBUG: E2E_RESET_EACH resets before every test (for --repeat-each); the reset takes ~40 s.
if (process.env.E2E_RESET_EACH) {
  test.beforeEach(() => resetDb());
  test.setTimeout(120_000);
} else {
  test.beforeAll(() => resetDb());
}
test.afterEach(async ({ page }, info) => dumpOnFailure(page, info.status !== info.expectedStatus));

async function asTeacher(page: Page) {
  await login(page, SEED.emails.teacher);
  await expect(page).toHaveURL(/\/teacher\/dashboard/);
}

async function fillIncident(page: Page, title: string) {
  await page.goto("/teacher/incidents/new");
  await page.waitForLoadState("networkidle");
  await page.locator('select[name="type"]').selectOption("behavioural");
  await page.locator('select[name="severity"]').selectOption("medium");
  await page.locator('input[name="title"]').fill(title);
  await page.locator('textarea[name="description"]').fill("Refused to follow instructions during the science practical.");
}

test("teacher drafts, edits, submits", async ({ page }) => {
  await asTeacher(page);
  await fillIncident(page, "Science practical");
  await page.locator('select[name="studentId"]').selectOption(SEED.students[1].id); // SJA-002, class 1
  await page.getByRole("button", { name: /save draft/i }).click();
  await expect(page).toHaveURL(/\/teacher\/incidents\/[0-9a-f-]{36}$/);
  await expect(page.getByText("Draft", { exact: true })).toBeVisible();

  await page.locator('input[name="title"]').fill("Science practical — goggles");
  await page.getByRole("button", { name: /save changes/i }).click();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: /submit for review/i }).click();
  await expect(page.getByText("Awaiting review", { exact: true })).toBeVisible();
  await expect(page.getByText("Science practical — goggles")).toBeVisible();
  await expect(page.locator('input[name="title"]')).toHaveCount(0);
  await expect(page.getByRole("button", { name: /save changes/i })).toHaveCount(0);
});

test("rejected incident shows review note and can be reopened and resubmitted", async ({ page }) => {
  const note = sql(`select review_note from public.incidents where id = '${SEED.incidents.rejected}';`);
  await asTeacher(page);
  await page.goto(`/teacher/incidents/${SEED.incidents.rejected}`);
  await expect(page.getByText("Changes requested", { exact: true })).toBeVisible();
  await expect(page.getByText(note)).toBeVisible();

  await page.getByRole("button", { name: /reopen to edit/i }).click();
  await expect(page.getByText("Draft", { exact: true })).toBeVisible();
  await page.locator('textarea[name="description"]').fill("Added the detail the administrator asked for: time, place and witnesses.");
  await page.getByRole("button", { name: /save changes/i }).click();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /submit for review/i }).click();
  await expect(page.getByText("Awaiting review", { exact: true })).toBeVisible();
});

test("teacher cannot log incident for untaught student", async ({ page }) => {
  const untaught = SEED.students[7].id; // class 2 (teacher2)
  await asTeacher(page);
  await fillIncident(page, "Tampered");
  await page.evaluate((id) => {
    const select = document.querySelector<HTMLSelectElement>('select[name="studentId"]')!;
    select.add(new Option("Someone else", id));
    select.value = id;
  }, untaught);
  await page.getByRole("button", { name: /save draft/i }).click();
  await expect(page.getByText("You do not have permission to do that.")).toBeVisible();
  expect(sql(`select count(*) from public.incidents where title = 'Tampered';`)).toBe("0");
});

test("a teacher with no classes sees an empty state", async ({ page, browser }) => {
  const email = "noclass@stjude.test";
  await login(page, SEED.emails.admin);
  await expect(page).toHaveURL(/\/admin\/dashboard/);
  await page.goto("/admin/staff");
  await page.waitForLoadState("networkidle");
  await page.locator('input[name="fullName"]').fill("Nomvula Noclass");
  await page.locator('input[name="email"]').fill(email);
  await page.locator('select[name="role"]').selectOption("teacher");
  await page.getByRole("button", { name: /send invite/i }).click();
  await expect(page.getByRole("row").filter({ hasText: email })).toContainText("Invited");

  const teacher = await browser.newPage();
  await followEmailLink(teacher, email);
  await teacher.locator('input[name="password"]').fill("TeacherPass123!");
  await teacher.locator('input[name="confirm"]').fill("TeacherPass123!");
  await teacher.getByRole("button", { name: /set password|save/i }).click();
  await expect(teacher).toHaveURL(/\/teacher\/dashboard/);
  await expect(teacher.getByRole("heading", { name: "No classes yet" })).toBeVisible();
  await expect(teacher.getByText("Ask your school office to add you to a class.")).toBeVisible();
  await teacher.close();
});
