import { test, expect } from "@playwright/test";
import { SEED } from "./seed-ids";
import { login, resetDb, sql } from "./helpers";

// The rollover archives every seed class, so start from a fresh seed (later specs reset again).
test.beforeAll(() => resetDb());

test("admin moves the school to 2027-2028", async ({ page }) => {
  await login(page, SEED.emails.admin);
  await expect(page).toHaveURL(/\/admin\/dashboard/);

  await page.goto("/admin/classes");
  await page.getByRole("link", { name: "Move to a new year" }).click();
  await expect(page).toHaveURL(/\/admin\/rollover$/);
  await page.waitForLoadState("networkidle"); // let React hydrate before using the wizard

  // Step 1: the suggested year follows the seed's 2026-2027.
  await expect(page.getByLabel("New school year")).toHaveValue("2027-2028");
  await page.getByRole("button", { name: "Next", exact: true }).click();

  // Step 2: suggestions replace the grade number; Grade 5A → Grade 6A (new) and Grade 6A → Grade 7A.
  const row = (classId: string) => page.getByTestId(`rollover-class-${classId}`);
  await expect(row(SEED.classes[0]).getByLabel("New class name")).toHaveValue("Grade 6A");
  await expect(row(SEED.classes[1]).getByLabel("New class name")).toHaveValue("Grade 6B");
  await expect(row(SEED.classes[2]).getByLabel("New class name")).toHaveValue("Grade 7A");
  await expect(row(SEED.classes[2]).getByLabel("New grade")).toHaveValue("7");
  await page.getByRole("button", { name: "Preview", exact: true }).click();

  // Step 3: preview counts.
  await expect(page.getByTestId("rollover-count-new-classes")).toHaveText("3");
  await expect(page.getByTestId("rollover-count-moving")).toHaveText("20");
  await expect(page.getByTestId("rollover-count-leaving")).toHaveText("0");
  await expect(page.getByTestId("rollover-count-archived")).toHaveText("3");

  await page.getByRole("button", { name: "Move to 2027-2028" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Yes, move on" }).click();
  await expect(page.getByTestId("rollover-result")).toContainText("20 learners moved up");
  await expect(page.getByRole("link", { name: "Assign teachers to the new classes" })).toBeVisible();

  // Learners moved: the seed's Grade 5A learners are now in the new Grade 6A, Grade 6A's in Grade 7A.
  expect(
    sql(`select string_agg(distinct c.name || ' ' || c.academic_year, ',') from students s join classes c on c.id = s.class_id
         where s.id in (${SEED.students.slice(0, 7).map((s) => `'${s.id}'`).join(",")})`),
  ).toBe("Grade 6A 2027-2028");
  expect(
    sql(`select string_agg(distinct c.name || ' ' || c.academic_year, ',') from students s join classes c on c.id = s.class_id
         where s.id in (${SEED.students.slice(14).map((s) => `'${s.id}'`).join(",")})`),
  ).toBe("Grade 7A 2027-2028");
  expect(sql(`select count(*) from classes where id in ('${SEED.classes.join("','")}') and archived_at is not null`)).toBe("3");

  // Old classes appear only in the Archived view.
  await page.goto("/admin/classes");
  const activeTable = page.getByRole("table", { name: "Classes" });
  await expect(activeTable.getByRole("link", { name: "Grade 7A" })).toBeVisible();
  await expect(activeTable.getByRole("link", { name: "Grade 5A" })).toHaveCount(0);
  await page.getByRole("link", { name: "Archived", exact: true }).click();
  await expect(page).toHaveURL(/view=archived/);
  const archivedTable = page.getByRole("table", { name: "Archived classes" });
  for (const name of ["Grade 5A", "Grade 5B", "Grade 6A"]) await expect(archivedTable.getByRole("link", { name })).toBeVisible();
  await expect(archivedTable.getByRole("link", { name: "Grade 7A" })).toHaveCount(0);

  // The dashboard reminds the admin that the new classes have no teachers.
  await page.goto("/admin/dashboard");
  await expect(page.getByText("3 classes have no homeroom teacher")).toBeVisible();
});

test("teacher's My classes no longer lists the archived class", async ({ page }) => {
  await login(page, SEED.emails.teacher);
  await expect(page).toHaveURL(/\/teacher\/dashboard/);
  await page.goto("/teacher/classes");
  await expect(page.getByRole("heading", { name: "My classes" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Grade 5A/ })).toHaveCount(0);
  await expect(page.getByText("No classes yet")).toBeVisible();
});
