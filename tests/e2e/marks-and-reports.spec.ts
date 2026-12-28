import { test, expect, type Browser, type Page } from "@playwright/test";
import { SEED } from "./seed-ids";
import { login, resetDb } from "./helpers";

const CHILD = SEED.students[0]; // taught by `teacher`, guarded by `parent`

test.beforeAll(() => resetDb());

async function signedIn(browser: Browser, email: string, home: RegExp): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await login(page, email);
  await expect(page).toHaveURL(home);
  return page;
}

test("marks reach the parent when shared, and the report when the office releases it", async ({ browser }) => {
  test.slow(); // three people
  const teacher = await signedIn(browser, SEED.emails.teacher, /\/teacher\/dashboard/);
  await teacher.goto(`/teacher/classes/${CHILD.classId}/marks?term=1`);
  await teacher.waitForLoadState("networkidle");
  const form = teacher.getByTestId("assessment-form");
  await form.getByLabel("Subject").fill("Maths");
  await form.getByLabel("What was assessed?").fill("Test 1");
  await form.getByLabel("Marks out of").fill("50");
  await form.getByRole("button", { name: "Next: enter marks" }).click();

  const sheet = teacher.getByTestId("mark-sheet");
  const mark = teacher.locator(`#mark-${CHILD.id}`);
  await mark.fill("51");
  await sheet.getByRole("button", { name: "Save marks" }).click();
  await expect(sheet.getByText("Marks must be between 0 and 50.")).toBeVisible();
  await expect(mark).toHaveValue("51"); // what was typed stays
  await teacher.getByRole("button", { name: "Paste from a spreadsheet" }).click();
  const paste = teacher.getByRole("dialog");
  await paste.getByLabel("Learners and marks").fill(`Learner\tAdmission number\tMark\n\t${CHILD.admissionNumber}\t35\nNobody Here\t\t10`);
  await paste.getByRole("button", { name: "Fill in marks" }).click();
  await expect(teacher.getByTestId("pasted-marks")).toContainText("Nobody Here is not in this class.");
  await expect(mark).toHaveValue("35");
  await sheet.getByRole("button", { name: "Save marks" }).click();
  await expect(teacher.getByText("Marks saved.").first()).toBeVisible();

  const parent = await signedIn(browser, SEED.emails.parent, /\/parent\/dashboard/);
  await parent.goto(`/parent/children/${CHILD.id}`);
  await expect(parent.getByTestId("shared-marks")).toHaveCount(0);
  await sheet.getByLabel("Parents can see their own child's mark").check();
  await sheet.getByRole("button", { name: "Save marks" }).click();
  await expect(async () => {
    await parent.reload();
    await expect(parent.getByTestId("shared-marks")).toContainText("35 / 50", { timeout: 1000 });
  }).toPass();

  await teacher.goto(`/teacher/classes/${CHILD.classId}/marks/comments?term=1`);
  await teacher.waitForLoadState("networkidle");
  await teacher.locator(`[name="comment-${CHILD.id}"]`).fill("Works hard.");
  await teacher.getByRole("button", { name: "Save comments" }).click();
  await expect(teacher.getByText("Comments saved.").first()).toBeVisible();

  const admin = await signedIn(browser, SEED.emails.admin, /\/admin\/dashboard/);
  await admin.goto(`/admin/reports/${CHILD.classId}?term=1`);
  await admin.waitForLoadState("networkidle");
  await expect(admin.getByTestId("report-preview")).toContainText("Maths 70%");
  await admin.getByRole("button", { name: "Release to parents" }).click();
  await admin.getByRole("dialog").getByRole("button", { name: "Release" }).click();
  await expect(admin.getByRole("button", { name: "Release again" })).toBeVisible();
  await admin.goto("/admin/reports?term=1");
  await expect(admin.getByText("Released", { exact: true })).toHaveCount(1);

  await parent.reload();
  await parent.getByRole("link", { name: /^Term 1 report/ }).click();
  await expect(parent.getByTestId("report-card")).toContainText("6, Meritorious");
  await expect(parent.getByText("Works hard.")).toBeVisible();
  const reportUrl = parent.url();

  const otherParent = await signedIn(browser, SEED.emails.parent2, /\/parent\/dashboard/);
  await otherParent.goto(reportUrl);
  await expect(otherParent.getByTestId("report-card")).toHaveCount(0);
});
