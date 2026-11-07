import { test, expect, type Page } from "@playwright/test";
import { SEED } from "./seed-ids";
import { login, resetDb, sql, studentFirstName } from "./helpers";

test.beforeAll(() => resetDb());

async function asAdmin(page: Page) {
  await login(page, SEED.emails.admin);
  await expect(page).toHaveURL(/\/admin\/dashboard/);
}

/** Creates a class, assigns teacher2 and the given students, and leaves the page on the class detail. */
async function createClassWithTeacher2(page: Page, name: string, admissions: string[]) {
  await page.goto("/admin/classes");
  await page.waitForLoadState("networkidle");
  await page.locator('input[name="name"]').fill(name);
  await page.locator('input[name="academicYear"]').fill("2026-2027");
  await page.getByRole("button", { name: /create class/i }).click();
  await page.getByRole("link", { name }).click();
  await expect(page).toHaveURL(/\/admin\/classes\/[0-9a-f-]{36}$/);
  await page.waitForLoadState("networkidle");

  await page.getByRole("checkbox", { name: /tina teacher/i }).check();
  await page.getByRole("button", { name: /save teachers/i }).click();
  await expect(page.getByText("Teachers saved.")).toBeVisible();

  for (const a of admissions) await page.getByRole("checkbox", { name: new RegExp(a) }).check();
  await page.getByRole("button", { name: /add selected/i }).click();
  for (const a of admissions) await expect(page.getByTestId("class-students")).toContainText(studentFirstName(a));
  return page.url();
}

test("admin creates class, assigns teacher and students", async ({ page, browser }) => {
  await asAdmin(page);
  await createClassWithTeacher2(page, "Grade 5A", ["SJA-015", "SJA-016"]);

  const teacher = await browser.newPage();
  await login(teacher, SEED.emails.teacher2);
  await expect(teacher).toHaveURL(/\/teacher\/dashboard/);
  await teacher.goto("/teacher/classes");
  await teacher.getByRole("link", { name: /Grade 5A/ }).click();
  await expect(teacher.getByText(studentFirstName("SJA-015"))).toBeVisible();
  await expect(teacher.getByText(studentFirstName("SJA-016"))).toBeVisible();
  await teacher.close();
});

test("invalid academic year rejected", async ({ page }) => {
  await asAdmin(page);
  await page.goto("/admin/classes");
  await page.waitForLoadState("networkidle");
  await page.locator('input[name="name"]').fill("Bad Year");
  await page.locator('input[name="academicYear"]').fill("2026-2028");
  await page.getByRole("button", { name: /create class/i }).click();
  await expect(page.getByText(/consecutive years/i)).toBeVisible();
});

test("teacher cannot open other class", async ({ page }) => {
  await login(page, SEED.emails.teacher);
  await expect(page).toHaveURL(/\/teacher\/dashboard/);
  await page.goto(`/teacher/classes/${SEED.classes[1]}`);
  await expect(page.getByText(/could not be found/i)).toBeVisible();
});

test("unassigning teacher removes access", async ({ page, browser }) => {
  await asAdmin(page);
  const classUrl = await createClassWithTeacher2(page, "Grade 6B", ["SJA-017"]);
  const classId = classUrl.split("/").pop()!;

  const teacher = await browser.newPage();
  await login(teacher, SEED.emails.teacher2);
  await expect(teacher).toHaveURL(/\/teacher\/dashboard/);
  await teacher.goto(`/teacher/classes/${classId}`);
  await expect(teacher.getByText(studentFirstName("SJA-017"))).toBeVisible();

  await page.getByRole("checkbox", { name: /tina teacher/i }).uncheck();
  await page.getByRole("button", { name: /save teachers/i }).click();
  await expect.poll(() => sql(`select count(*) from public.class_teachers where class_id = '${classId}';`)).toBe("0");

  await teacher.reload();
  await expect(teacher.getByText(/could not be found/i)).toBeVisible();
  await teacher.close();
});

test("class edit form shows the saved values after saving", async ({ page }) => {
  await asAdmin(page);
  await page.goto("/admin/classes");
  await page.waitForLoadState("networkidle");
  await page.locator('input[name="name"]').fill("Grade 7C");
  await page.locator('input[name="academicYear"]').fill("2026-2027");
  await page.getByRole("button", { name: /create class/i }).click();
  await page.getByRole("link", { name: "Grade 7C" }).click();
  await expect(page).toHaveURL(/\/admin\/classes\/[0-9a-f-]{36}$/);
  await page.waitForLoadState("networkidle");

  await page.locator('input[name="name"]').fill("Grade 7D");
  await page.locator('select[name="grade"]').selectOption("7");
  await page.getByRole("button", { name: /save class/i }).click();
  await expect(page.getByText("Saved.")).toBeVisible();

  // React resets a submitted form to its default values; those must be the newly saved ones.
  await expect(page.locator('input[name="name"]')).toHaveValue("Grade 7D");
  await expect(page.locator('select[name="grade"]')).toHaveValue("7");
});
