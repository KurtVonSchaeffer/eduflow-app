import { test, expect, type Page } from "@playwright/test";
import { SEED } from "./seed-ids";
import { login, resetDb, sql } from "./helpers";

test.beforeAll(() => resetDb());

async function signIn(page: Page, email: string, home: RegExp) {
  await login(page, email);
  await expect(page).toHaveURL(home);
}

async function optionLabels(page: Page, selector: string): Promise<string[]> {
  return page.locator(`${selector} option`).allTextContents();
}

test("a Foundation Phase learner gets Foundation observation types, saved with the matching category", async ({ page }) => {
  const learner = SEED.students[0]; // class 1 (teacher)
  sql(`update public.classes set grade = 1 where id = '${SEED.classes[0]}';`);
  try {
    await signIn(page, SEED.emails.teacher, /\/teacher\/dashboard/);
    await page.goto("/teacher/incidents/new");
    await page.waitForLoadState("networkidle");
    await page.locator('select[name="studentId"]').selectOption(learner.id);

    const types = page.locator('select[name="observationTypeId"]');
    await expect(types).toBeVisible();
    const labels = await optionLabels(page, 'select[name="observationTypeId"]');
    expect(labels).toEqual(expect.arrayContaining(["Sharing and kindness", "Listening in class", "Toileting accident", "Something else"]));
    expect(labels).not.toContain("Late for class");

    await types.selectOption({ label: "Toileting accident" });
    await page.locator('select[name="severity"]').selectOption("low");
    await page.locator('input[name="title"]').fill("Accident before break");
    await page.locator('textarea[name="description"]').fill("Had an accident before break; changed into spare clothes from the office.");
    await page.getByRole("button", { name: /save draft/i }).click();
    await expect(page).toHaveURL(/\/teacher\/incidents\/[0-9a-f-]{36}$/);

    expect(
      sql(`select i.type || '|' || t.label from public.incidents i join public.observation_types t on t.id = i.observation_type_id
           where i.title = 'Accident before break';`),
    ).toBe("health|Toileting accident");
  } finally {
    sql(`update public.classes set grade = 5 where id = '${SEED.classes[0]}';`);
  }
});

test("when a phase has no types switched on, teachers choose from the five categories", async ({ page }) => {
  sql(`update public.observation_types set active = false where school_id = '${SEED.school}';`);
  try {
    await signIn(page, SEED.emails.teacher, /\/teacher\/dashboard/);
    await page.goto("/teacher/incidents/new");
    await page.waitForLoadState("networkidle");
    await page.locator('select[name="studentId"]').selectOption(SEED.students[1].id);
    await expect(page.locator('select[name="observationTypeId"]')).toHaveCount(0);
    expect(await optionLabels(page, 'select[name="type"]')).toEqual(["Behavioural", "Academic", "Health", "Positive observation", "Other"]);
  } finally {
    sql(`update public.observation_types set active = true where school_id = '${SEED.school}';`);
  }
});

test("a grade head sees My grade with every class in the grade; other teachers do not", async ({ page, browser }) => {
  await signIn(page, SEED.emails.teacher2, /\/teacher\/dashboard/);
  await page.getByRole("link", { name: "My grade" }).first().click();
  await expect(page).toHaveURL(/\/teacher\/grade$/);
  const grade5 = page.getByTestId("grade-dashboard-5");
  await expect(grade5.getByRole("heading", { name: "Grade 5", level: 1 })).toBeVisible();
  await expect(grade5.getByRole("link", { name: /Grade 5A/ })).toBeVisible(); // taught by teacher, not teacher2
  await expect(grade5.getByRole("link", { name: /Grade 5B/ })).toBeVisible();
  await expect(grade5.getByRole("link", { name: /Grade 6A/ })).toHaveCount(0);
  await expect(page.getByTestId("awaiting-5")).toHaveText("1");
  await expect(grade5.getByText("Disruption during assembly")).toBeVisible();

  // Read-only: the grade head can open the entry but has no actions on it.
  await grade5.getByRole("link", { name: /Disruption during assembly/ }).click();
  await expect(page.getByText("Repeatedly talking during assembly")).toBeVisible();
  await expect(page.getByRole("button", { name: /submit|reopen|save/i })).toHaveCount(0);

  // "My classes" stays limited to classes teacher2 teaches.
  await page.goto("/teacher/classes");
  await expect(page.getByRole("link", { name: /Grade 5B/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Grade 5A/ })).toHaveCount(0);

  const other = await (await browser.newContext()).newPage();
  await signIn(other, SEED.emails.teacher, /\/teacher\/dashboard/);
  await expect(other.getByRole("link", { name: "My grade" })).toHaveCount(0);
  await other.goto("/teacher/grade");
  await expect(other.getByRole("heading", { name: "You are not a grade head" })).toBeVisible();
  await other.close();
});

test("the review panel shows the learner's phase wording guidance above an empty summary box", async ({ page }) => {
  await signIn(page, SEED.emails.admin, /\/admin\/dashboard/);
  await page.goto(`/admin/incidents/${SEED.incidents.submitted}`); // students[1], Grade 5 (Intermediate Phase)
  await page.waitForLoadState("networkidle");
  const guidance = page.getByTestId("parent-wording-guidance");
  await expect(guidance).toContainText("Writing for Intermediate Phase");
  await expect(guidance).toContainText("Keep it clear and friendly.");
  await expect(page.locator('textarea[name="parentSummary"]')).toHaveValue("");
});

test("admin sees every grade grouped by phase and opens one grade", async ({ page }) => {
  await signIn(page, SEED.emails.admin, /\/admin\/dashboard/);
  await page.goto("/admin/grades");
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("heading", { level: 2, name: "Intermediate Phase" })).toBeVisible();
  const five = page.getByTestId("grade-card-5");
  await expect(five).toContainText("2 classes");
  await expect(five).toContainText("Grade head: Tina Teacher");
  await expect(page.getByTestId("grade-card-6")).toContainText("1 class");
  await expect(page.getByTestId("grade-card-6")).toContainText("No grade head");

  await five.click();
  await expect(page).toHaveURL(/\/admin\/grades\/5$/);
  await expect(page.getByRole("heading", { level: 1, name: "Grade 5" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Grade 5A/ })).toHaveAttribute("href", `/admin/classes/${SEED.classes[0]}`);
  await expect(page.getByRole("link", { name: /Grade 6A/ })).toHaveCount(0);
});

test("admin edits phase guidance, adds an observation type and assigns a grade head", async ({ page, browser }) => {
  await signIn(page, SEED.emails.admin, /\/admin\/dashboard/);
  await page.goto("/admin/settings");
  await page.waitForLoadState("networkidle");

  // Overlapping ranges are refused and the typed values are kept.
  const phases = page.getByTestId("phases-settings");
  await phases.locator('select[name="phases.0.maxGrade"]').selectOption("4");
  await phases.getByRole("button", { name: "Save phases" }).click();
  await expect(phases.getByText("Overlaps with Intermediate Phase.")).toBeVisible();
  await expect(phases.locator('select[name="phases.0.maxGrade"]')).toHaveValue("4");
  await phases.locator('select[name="phases.0.maxGrade"]').selectOption("3");
  await phases.locator('textarea[name="phases.1.guidance"]').fill("Use plain words and say what happens next.");
  await phases.getByRole("button", { name: "Save phases" }).click();
  await expect(phases.getByText("Saved. Phases are updated.")).toBeVisible();
  expect(sql(`select parent_wording_guidance from public.school_phases where school_id = '${SEED.school}' and name = 'Intermediate Phase';`)).toBe(
    "Use plain words and say what happens next.",
  );

  const add = page.getByTestId("add-observation-type");
  await add.locator('input[name="label"]').fill("Kind to a classmate");
  await add.locator('select[name="phaseId"]').selectOption({ label: "Intermediate Phase" });
  await add.locator('select[name="category"]').selectOption("positive");
  await add.getByRole("button", { name: "Add type" }).click();
  await expect(add.getByText("Added.")).toBeVisible();
  const row = page.getByTestId("observation-type").filter({ has: page.locator('input[value="Kind to a classmate"]') });
  await expect(row).toBeVisible();
  await row.getByRole("button", { name: "Switch off" }).click();
  await expect(row.getByText("Off", { exact: true })).toBeVisible();

  await page.goto("/admin/staff");
  await page.waitForLoadState("networkidle");
  const heads = page.getByTestId("grade-heads");
  await heads.locator('select[name="profileId"]').selectOption({ label: "Tom Teacher" });
  await heads.locator('select[name="grade"]').selectOption({ label: "Grade 6" });
  await heads.getByRole("button", { name: "Add grade head" }).click();
  await expect(heads.getByTestId("grade-head").filter({ hasText: "Tom Teacher" })).toContainText("Grade 6");

  const teacher = await (await browser.newContext()).newPage();
  await signIn(teacher, SEED.emails.teacher, /\/teacher\/dashboard/);
  await teacher.goto("/teacher/grade");
  await expect(teacher.getByTestId("grade-dashboard-6").getByRole("link", { name: /Grade 6A/ })).toBeVisible();
  await teacher.close();

  await heads.getByRole("button", { name: "Remove Tom Teacher as head of Grade 6" }).click();
  await expect(heads.getByTestId("grade-head").filter({ hasText: "Tom Teacher" })).toHaveCount(0);
});
