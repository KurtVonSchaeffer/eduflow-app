import { test, expect, type Browser, type Page } from "@playwright/test";
import { SEED } from "./seed-ids";
import { login, resetDb, studentFirstName } from "./helpers";

const CHILD = SEED.students[0]; // taught by `teacher`, guarded by `parent`

test.beforeAll(() => resetDb());

async function signedIn(browser: Browser, email: string, home: RegExp): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await login(page, email);
  await expect(page).toHaveURL(home);
  return page;
}

test("a teacher asks, the parent answers and changes it, and staff see the answer", async ({ browser }) => {
  test.slow(); // three people
  const firstName = studentFirstName(CHILD.admissionNumber);
  const teacher = await signedIn(browser, SEED.emails.teacher, /\/teacher\/dashboard/);
  await teacher.goto(`/teacher/classes/${CHILD.classId}`);
  await teacher.getByRole("link", { name: "Permission slips" }).click();
  await teacher.waitForURL(/\/slips$/);
  await teacher.waitForLoadState("networkidle");
  const form = teacher.getByTestId("slip-form");
  await form.getByLabel("What is it for?").fill("Outing to the zoo");
  await form.getByLabel("What parents need to know").fill("By bus, home by 15:00.");
  await form.getByLabel("Date").fill("2099-03-12");
  await form.getByLabel("Answer by").fill("2099-03-13");
  await form.getByRole("button", { name: "Send to parents" }).click();
  await expect(form.getByText("Choose the day itself or an earlier one.")).toBeVisible();
  await expect(form.getByLabel("What is it for?")).toHaveValue("Outing to the zoo"); // what was typed stays
  await form.getByLabel("Answer by").fill("2099-03-10");
  await form.getByRole("button", { name: "Send to parents" }).click();
  await teacher.getByTestId("slip-links").getByRole("link", { name: /Outing to the zoo.*not answered/ }).click();
  await expect(teacher.getByTestId("slip-not-answered")).toContainText(firstName);
  await teacher.waitForLoadState("networkidle");
  await teacher.getByRole("button", { name: "Remind parents" }).click();
  await teacher.getByRole("dialog").getByRole("button", { name: "Send reminder" }).click();
  await expect(teacher.getByText("Parents were already emailed today. You can send a reminder tomorrow.", { exact: true })).toBeVisible();

  const parent = await signedIn(browser, SEED.emails.parent, /\/parent\/dashboard/);
  await parent.waitForLoadState("networkidle");
  const row = parent.getByTestId("parent-slips").getByRole("listitem").filter({ hasText: `Outing to the zoo: ${firstName}` });
  await row.getByRole("button", { name: /^No/ }).click();
  await expect(row).toContainText(`No, ${firstName} may not take part.`);
  await row.getByRole("button", { name: /^Change to yes/ }).click();
  await expect(row).toContainText(`Yes, ${firstName} may take part.`);
  await parent.goto(`/parent/children/${CHILD.id}/data`);
  await expect(parent.getByTestId("child-copy")).toContainText("Outing to the zoo");

  await teacher.reload();
  await expect(teacher.getByTestId("slip-yes")).toContainText(firstName);

  const admin = await signedIn(browser, SEED.emails.admin, /\/admin\/dashboard/);
  await admin.goto("/admin/slips");
  await admin.getByRole("link", { name: /Outing to the zoo/ }).click();
  await expect(admin.getByTestId("slip-yes")).toContainText(firstName);
  await admin.waitForLoadState("networkidle");
  await admin.getByRole("button", { name: 'Remove "Outing to the zoo"' }).click();
  await admin.getByRole("dialog").getByRole("button", { name: "Remove" }).click();
  await expect(admin).toHaveURL(/\/admin\/slips$/);
  await parent.goto("/parent/dashboard");
  await expect(parent.getByTestId("parent-slips")).toHaveCount(0);
});
