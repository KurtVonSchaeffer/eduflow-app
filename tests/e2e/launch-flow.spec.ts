import { test, expect } from "@playwright/test";
import { SEED } from "./seed-ids";
import { followEmailLink, login, resetDb, sql, studentFirstName } from "./helpers";

test.beforeAll(() => resetDb());

/** Spec §6: the whole launch flow on a fresh database. */
test("launch flow: invite → class → link code → parent → incident → approval → parent view", async ({ page: admin, browser }) => {
  test.setTimeout(300_000);
  const teacherEmail = "launch.teacher@stjude.test";
  const parentEmail = "launch.parent@stjude.test";
  const admission = "SJA-020";
  const childName = studentFirstName(admission);
  const teacherDescription = "Shouted at a classmate during maths and refused to apologise when asked.";
  const parentSummary = "We had a difficult moment in maths today and are working on calm ways to disagree.";

  // 1. Admin invites a teacher, who accepts.
  await login(admin, SEED.emails.admin);
  await expect(admin).toHaveURL(/\/admin\/dashboard/);
  await admin.goto("/admin/staff");
  await admin.waitForLoadState("networkidle");
  await admin.locator('input[name="fullName"]').fill("Lerato Launch");
  await admin.locator('input[name="email"]').fill(teacherEmail);
  await admin.getByRole("button", { name: /send invite/i }).click();
  await expect(admin.getByRole("row").filter({ hasText: teacherEmail })).toContainText("Invited");

  const teacher = await browser.newPage();
  await followEmailLink(teacher, teacherEmail);
  await teacher.locator('input[name="password"]').fill("LaunchTeacher123!");
  await teacher.locator('input[name="confirm"]').fill("LaunchTeacher123!");
  await teacher.getByRole("button", { name: /set password|save/i }).click();
  await expect(teacher).toHaveURL(/\/teacher\/dashboard/);

  // 2. Admin creates a class, assigns the teacher and a student.
  await admin.goto("/admin/classes");
  await admin.waitForLoadState("networkidle");
  await admin.locator('input[name="name"]').fill("Launch Class");
  await admin.locator('input[name="academicYear"]').fill("2026-2027");
  await admin.getByRole("button", { name: /create class/i }).click();
  await admin.getByRole("link", { name: "Launch Class" }).click();
  await admin.waitForLoadState("networkidle");
  await admin.getByRole("checkbox", { name: /lerato launch/i }).check();
  await admin.getByRole("button", { name: /save teachers/i }).click();
  await expect(admin.getByText("Teachers saved.")).toBeVisible();
  await admin.getByRole("checkbox", { name: new RegExp(admission) }).check();
  await admin.getByRole("button", { name: /add selected/i }).click();
  await expect(admin.getByTestId("class-students")).toContainText(childName);

  // 3. Admin generates the student's link code.
  await admin.goto(`/admin/students?q=${admission}`);
  await admin.getByRole("row").filter({ hasText: admission }).getByRole("link").click();
  await admin.waitForLoadState("networkidle");
  await admin.getByRole("button", { name: /generate link code/i }).click();
  const code = (await admin.getByTestId("link-code").textContent())!.trim();
  const studentId = admin.url().split("/").pop()!;

  // 4. Parent signs up with the code and confirms their email.
  const parent = await browser.newPage();
  await parent.goto("/auth/signup");
  await parent.waitForLoadState("networkidle");
  await parent.locator('input[name="fullName"]').fill("Palesa Parent");
  await parent.locator('input[name="email"]').fill(parentEmail);
  await parent.locator('input[name="password"]').fill("LaunchParent123!");
  await parent.locator('input[name="code"]').fill(code);
  await parent.getByRole("checkbox", { name: /privacy policy/i }).check();
  await parent.getByRole("button", { name: /create account/i }).click();
  await expect(parent.getByRole("heading", { name: /check your email/i })).toBeVisible();
  await followEmailLink(parent, parentEmail);
  await expect(parent).toHaveURL(/\/parent\/dashboard/);
  await expect(parent.getByText(childName).first()).toBeVisible();
  await expect(parent.getByText("Please accept our privacy policy")).toHaveCount(0); // accepted while signing up

  // 5. Teacher logs and submits an incident.
  await teacher.goto("/teacher/incidents/new");
  await teacher.waitForLoadState("networkidle");
  await teacher.locator('select[name="studentId"]').selectOption(studentId);
  await teacher.locator('input[name="title"]').fill("Disagreement in maths");
  await teacher.locator('textarea[name="description"]').fill(teacherDescription);
  await teacher.getByRole("button", { name: /save draft/i }).click();
  await expect(teacher).toHaveURL(/\/teacher\/incidents\/[0-9a-f-]{36}$/);
  await teacher.getByRole("button", { name: /submit for review/i }).click();
  await expect(teacher.getByText("Awaiting review", { exact: true })).toBeVisible();

  // 6. Admin approves with edited, parent-facing wording.
  await admin.goto("/admin/incidents");
  await admin.getByRole("listitem").getByRole("link").filter({ hasText: "Disagreement in maths" }).click();
  await admin.waitForLoadState("networkidle");
  await admin.locator('textarea[name="parentSummary"]').fill(parentSummary);
  await admin.getByRole("button", { name: /approve and share/i }).click();
  await expect(admin.getByText("Shared with parents", { exact: true })).toBeVisible();

  // 7. Parent sees only the edited summary.
  await parent.goto(`/parent/children/${studentId}`);
  await expect(parent.getByText(parentSummary)).toBeVisible();
  await expect(parent.getByText(teacherDescription)).toHaveCount(0);

  // 8. A different parent cannot see this child.
  const parent2 = await browser.newPage();
  await login(parent2, SEED.emails.parent2);
  await expect(parent2).toHaveURL(/\/parent\/dashboard/);
  await parent2.goto(`/parent/children/${studentId}`);
  await expect(parent2.getByText(/could not be found/i)).toBeVisible();
  expect(sql(`select count(*) from public.guardianships where student_id = '${studentId}';`)).toBe("1");

  // 9. Signed-out visitors are sent to login from every portal.
  const anon = await browser.newPage();
  for (const path of ["/admin/dashboard", "/teacher/dashboard", "/parent/dashboard", "/super-admin/dashboard"]) {
    await anon.goto(path);
    await expect(anon).toHaveURL(/\/auth\/login\?next=/);
  }
});
