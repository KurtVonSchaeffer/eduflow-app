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

test("a detention goes from the teacher to the learner's printable record", async ({ browser }) => {
  test.slow(); // three people
  const teacher = await signedIn(browser, SEED.emails.teacher, /\/teacher\/dashboard/);
  await teacher.goto(`/teacher/students/${CHILD.id}`);
  await teacher.waitForLoadState("networkidle");
  const form = teacher.getByTestId("detention-form");
  await form.getByLabel("Reason").fill("Late three times this week");
  await form.getByRole("button", { name: "Give detention" }).click();
  const list = teacher.getByTestId("detentions");
  await expect(list).toContainText("Late three times this week");
  await list.getByRole("button", { name: "Record" }).click();
  await teacher.getByLabel("Did the learner come?").selectOption("missed");
  await teacher.getByLabel("Supervised by").fill("Coach Sithole");
  await teacher.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(list).toContainText("Did not come");
  await expect(list.getByRole("button")).toHaveCount(0); // only an administrator can correct it now

  const admin = await signedIn(browser, SEED.emails.admin, /\/admin\/dashboard/);
  await admin.goto(`/admin/students/${CHILD.id}`);
  await admin.getByRole("link", { name: "Full record" }).click();
  const record = admin.getByTestId("record-entries");
  await expect(record).toContainText("Late three times this week");
  await expect(record).toContainText("Supervised by Coach Sithole.");
  await admin.goto(`/admin/students/${CHILD.id}/record?from=2020-01-01&to=2020-01-31`);
  await expect(admin.getByText("Nothing on file in this time.")).toBeVisible();

  const parent = await signedIn(browser, SEED.emails.parent, /\/parent\/dashboard/);
  await parent.goto(`/parent/children/${CHILD.id}`);
  await expect(parent.getByText("Late three times this week")).toHaveCount(0);
});

test("the wording a report was sent back with stays on it", async ({ browser }) => {
  test.slow(); // two people
  const id = SEED.incidents.submitted;
  const admin = await signedIn(browser, SEED.emails.admin, /\/admin\/dashboard/);
  await admin.goto(`/admin/incidents/${id}`);
  await admin.waitForLoadState("networkidle");
  await admin.locator('textarea[name="reviewNote"]').fill("Only what you saw, please.");
  await admin.getByRole("button", { name: /request changes/i }).click();
  await expect(admin.getByTestId("earlier-wording")).toContainText("Only what you saw, please.");

  const teacher = await signedIn(browser, SEED.emails.teacher, /\/teacher\/dashboard/);
  await teacher.goto(`/teacher/incidents/${id}`);
  await expect(teacher.getByTestId("earlier-wording")).toContainText("Only what you saw, please.");
});
