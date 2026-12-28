import { test, expect, type Browser, type Page } from "@playwright/test";
import { SEED } from "./seed-ids";
import { login, resetDb } from "./helpers";

const CHILD = SEED.students[0]; // taught by `teacher`, guarded by `parent`
const CLASSMATE = SEED.students[1];

test.beforeAll(() => resetDb());

async function signedIn(browser: Browser, email: string, home: RegExp): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await login(page, email);
  await expect(page).toHaveURL(home);
  return page;
}

test("the office adds a fundraiser, the teacher records money and parents see only the school's total", async ({ browser }) => {
  test.slow(); // three people
  const admin = await signedIn(browser, SEED.emails.admin, /\/admin\/dashboard/);
  await admin.goto("/admin/fundraisers");
  await admin.waitForLoadState("networkidle");
  const form = admin.getByTestId("fundraiser-form");
  await form.getByLabel("What is it?").fill("Fun run");
  await form.getByLabel("Goal for the school (R)").fill("5 000");
  await form.getByLabel("Last day").fill("2099-03-12");
  await form.getByLabel("How to pay").fill("Cash in an envelope");
  await form.getByRole("button", { name: "Add fundraiser" }).click();
  await expect(admin.getByTestId("fundraiser-links")).toContainText("Fun run");

  const teacher = await signedIn(browser, SEED.emails.teacher, /\/teacher\/dashboard/);
  await teacher.goto(`/teacher/classes/${CHILD.classId}`);
  await teacher.getByRole("link", { name: "Fundraisers" }).click();
  await teacher.getByRole("link", { name: /Fun run/ }).click();
  await teacher.waitForLoadState("networkidle");
  const sheet = teacher.getByTestId("amount-sheet");
  await teacher.locator(`#amount-${CHILD.id}`).fill("50");
  await teacher.locator(`#amount-${CLASSMATE.id}`).fill("2o");
  await sheet.getByRole("button", { name: "Save amounts" }).click();
  await expect(sheet.getByText('"2o" is not an amount.')).toBeVisible();
  await expect(teacher.locator(`#amount-${CHILD.id}`)).toHaveValue("50"); // what was typed stays
  await teacher.locator(`#amount-${CLASSMATE.id}`).fill("20.50");
  await sheet.getByRole("button", { name: "Save amounts" }).click();
  await expect(teacher.getByTestId("class-total")).toContainText(/raised R\s70\.50\./);
  await expect(teacher.locator(`#amount-${CHILD.id}`)).toHaveValue("50"); // what was saved shows
  await expect(teacher.locator(`#amount-${CLASSMATE.id}`)).toHaveValue("20.50");

  const parent = await signedIn(browser, SEED.emails.parent, /\/parent\/dashboard/);
  const card = parent.getByTestId("parent-fundraisers");
  await expect(card).toContainText(/The school has raised R\s70\.50\. The goal is R\s5\s000\.00\./);
  await expect(card).toContainText("Cash in an envelope");
  await expect(card).not.toContainText(/50\.00|20\.50/);

  await admin.getByRole("link", { name: /Fun run/ }).click();
  await expect(admin.getByTestId("fundraiser-total")).toContainText(/R\s70\.50 raised of R\s5\s000\.00/);
  await expect(admin.getByRole("row").filter({ hasText: /R\s70\.50/ })).toHaveCount(1);
  await admin.getByRole("button", { name: 'Remove "Fun run"' }).click();
  await admin.getByRole("dialog").getByRole("button", { name: "Remove" }).click();
  await expect(admin).toHaveURL(/\/admin\/fundraisers$/);
  await parent.reload();
  await expect(card).toHaveCount(0);
});
