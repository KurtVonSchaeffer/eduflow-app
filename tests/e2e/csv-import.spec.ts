import { test, expect, type Page } from "@playwright/test";
import { SEED } from "./seed-ids";
import { login, resetDb, sql, studentFirstName } from "./helpers";

test.beforeAll(() => resetDb());

const HEADER = "admission_number,first_name,last_name,date_of_birth,class_name,grade";

function csvFile(name: string, lines: string[]) {
  return { name, mimeType: "text/csv", buffer: Buffer.from([HEADER, ...lines].join("\r\n") + "\r\n", "utf8") };
}

async function asAdmin(page: Page) {
  await login(page, SEED.emails.admin);
  await expect(page).toHaveURL(/\/admin\/dashboard/);
}

async function openImport(page: Page) {
  await page.goto("/admin/students");
  await page.getByRole("link", { name: "Import from CSV" }).click();
  await expect(page).toHaveURL(/\/admin\/students\/import$/);
  await expect(page.getByRole("heading", { name: "Import learners" })).toBeVisible();
  await page.waitForLoadState("networkidle"); // let React hydrate before submitting
}

test("admin downloads the template", async ({ page }) => {
  await asAdmin(page);
  const res = await page.request.get("/admin/students/import/template");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("text/csv");
  expect(res.headers()["content-disposition"]).toContain("eduflow-learners-template.csv");
  expect((await res.text()).split(/\r?\n/)[0]).toBe(HEADER);
});

test("admin imports a new learner, updates an existing one and creates a class", async ({ page }) => {
  const existing = SEED.students[1]; // SJA-002, Ben Brown, class 1
  await asAdmin(page);
  await openImport(page);

  await page.locator('input[name="file"]').setInputFiles(
    csvFile("learners.csv", ["IMP-001,Naledi,Khumalo,2016-04-01,Grade 7Z,7", `${existing.admissionNumber},Benjamin,Brown,,,`]),
  );
  await page.getByRole("button", { name: "Check file" }).click();

  await expect(page.getByTestId("import-count-new")).toHaveText("1");
  await expect(page.getByTestId("import-count-updated")).toHaveText("1");
  await expect(page.getByTestId("import-count-unchanged")).toHaveText("0");
  await expect(page.getByTestId("import-count-errors")).toHaveText("0");
  await expect(page.getByText("New class, Grade 7")).toBeVisible();
  // Nothing is saved before Confirm.
  expect(sql(`select count(*) from public.students where admission_number = 'IMP-001';`)).toBe("0");

  await page.getByRole("button", { name: "Confirm import" }).click();
  await expect(page.getByTestId("import-result")).toContainText("1 learner added, 1 updated, 0 unchanged.");
  await expect(page.getByTestId("import-result")).toContainText("1 class created.");

  expect(
    sql(`select s.first_name || '|' || s.status || '|' || c.name || '|' || c.grade
         from public.students s join public.classes c on c.id = s.class_id
         where s.admission_number = 'IMP-001';`),
  ).toBe("Naledi|active|Grade 7Z|7");
  expect(studentFirstName(existing.admissionNumber)).toBe("Benjamin");
  expect(sql(`select class_id from public.students where admission_number = '${existing.admissionNumber}';`)).toBe(existing.classId);
  expect(sql(`select count(*) from public.audit_log where action = 'students.imported';`)).toBe("1");

  await page.goto("/admin/students?q=IMP-001");
  await expect(page.getByRole("row").filter({ hasText: "IMP-001" })).toContainText("Khumalo, Naledi");
});

test("a file with an error row cannot be imported and changes nothing", async ({ page }) => {
  await asAdmin(page);
  await openImport(page);
  const before = sql(`select count(*) from public.students;`);

  await page.locator('input[name="file"]').setInputFiles(
    csvFile("broken.csv", ["IMP-100,Valid,Row,,Grade 8Q,8", "IMP-101,,Missing,,,"]),
  );
  await page.getByRole("button", { name: "Check file" }).click();

  await expect(page.getByTestId("import-count-errors")).toHaveText("1");
  await expect(page.getByTestId("import-errors")).toContainText("Row 3:");
  await expect(page.getByTestId("import-errors")).toContainText("Enter a first name.");
  await expect(page.getByRole("button", { name: "Confirm import" })).toBeDisabled();

  expect(sql(`select count(*) from public.students;`)).toBe(before);
  expect(sql(`select count(*) from public.students where admission_number in ('IMP-100', 'IMP-101');`)).toBe("0");
  expect(sql(`select count(*) from public.classes where name = 'Grade 8Q';`)).toBe("0");
});
