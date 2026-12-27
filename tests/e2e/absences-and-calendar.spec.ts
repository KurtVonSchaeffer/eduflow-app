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

test("a parent reports an absence; the register and the office show it; the parent takes it back", async ({ browser }) => {
  const parent = await signedIn(browser, SEED.emails.parent, /\/parent\/dashboard/);
  await parent.goto(`/parent/children/${CHILD.id}`);
  await parent.waitForLoadState("networkidle");
  const form = parent.getByTestId("absence-form");
  await form.getByLabel("Reason (optional)").fill("Fever");
  await form.getByRole("button", { name: "Tell the school" }).click();
  await expect(parent.getByTestId("absence-reports")).toContainText("Fever");

  const teacher = await signedIn(browser, SEED.emails.teacher, /\/teacher\/dashboard/);
  await teacher.goto(`/teacher/classes/${CHILD.classId}/register`);
  await expect(teacher.getByTestId("reported-away")).toHaveText("A parent reported them away: Fever");
  await expect(teacher.getByTestId("count-excused")).toHaveText("Excused: 1");

  const admin = await signedIn(browser, SEED.emails.admin, /\/admin\/dashboard/);
  await admin.goto("/admin/attendance");
  await expect(admin.getByTestId("reported-away")).toContainText("Fever");

  await parent.getByRole("button", { name: /^Take back absence/ }).click();
  await parent.getByRole("dialog").getByRole("button", { name: "Take back" }).click();
  await expect(parent.getByTestId("absence-reports")).toHaveCount(0);
});

test("an admin adds events; each parent sees only what is meant for them", async ({ browser }) => {
  const admin = await signedIn(browser, SEED.emails.admin, /\/admin\/dashboard/);
  await admin.goto("/admin/calendar");
  await admin.waitForLoadState("networkidle");
  const form = admin.getByTestId("event-form");
  const add = async (title: string, date: string, classId?: string) => {
    await form.getByLabel("What is it?").fill(title);
    await form.getByLabel("Date", { exact: true }).fill(date);
    if (classId) {
      await form.getByLabel("Who should see this").selectOption("class");
      await form.getByLabel("Class", { exact: true }).selectOption(classId);
    }
    await form.getByRole("button", { name: "Add event" }).click();
    await expect(admin.getByTestId("event-list")).toContainText(title);
  };
  await add("Sports day", "2099-03-05");
  await add("Class play", "2099-03-06", CHILD.classId);

  const parent = await signedIn(browser, SEED.emails.parent, /\/parent\/dashboard/);
  await expect(parent.getByTestId("event-list")).toContainText("Class play");
  await parent.getByRole("link", { name: "See calendar" }).click();
  await parent.waitForURL("**/parent/calendar");
  await expect(parent.getByTestId("event-list")).toContainText("Thu, 5 Mar 2099");

  const otherParent = await signedIn(browser, SEED.emails.parent2, /\/parent\/dashboard/);
  await expect(otherParent.getByTestId("event-list")).toContainText("Sports day");
  await expect(otherParent.getByTestId("event-list")).not.toContainText("Class play");

  await admin.getByRole("button", { name: 'Remove "Sports day"' }).click();
  await admin.getByRole("dialog").getByRole("button", { name: "Remove" }).click();
  await expect(admin.getByTestId("event-list")).not.toContainText("Sports day");
});
