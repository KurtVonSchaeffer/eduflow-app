import { test, expect, type Browser, type Page } from "@playwright/test";
import { SEED } from "./seed-ids";
import { countRows, login, resetDb, studentFirstName } from "./helpers";

const CHILD = SEED.students[0]; // guarded by `parent`, with an approved update and a contact

test.beforeAll(() => resetDb());

async function signedIn(browser: Browser, email: string, home: RegExp): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await login(page, email);
  await expect(page).toHaveURL(home);
  await page.waitForLoadState("networkidle");
  return page;
}

test("another family cannot open the copy", async ({ browser }) => {
  expect(countRows(`public.students where id = '${CHILD.id}'`)).toBe(1); // before the next test deletes them
  const other = await signedIn(browser, SEED.emails.parent2, /\/parent\/dashboard/);
  await other.goto(`/parent/children/${CHILD.id}/data`);
  await expect(other.getByText(/could not be found/i)).toBeVisible();
});

test("a parent accepts the policy, gets a copy and asks for deletion, and the school answers", async ({ browser }) => {
  test.slow(); // two people
  const name = studentFirstName(CHILD.admissionNumber);
  const admin = await signedIn(browser, SEED.emails.admin, /\/admin\/dashboard/);
  await admin.goto("/admin/privacy");
  await expect(admin.getByTestId("not-accepted")).toContainText(SEED.emails.parent);

  const parent = await signedIn(browser, SEED.emails.parent, /\/parent\/dashboard/);
  await parent.getByRole("button", { name: "I have read it and accept" }).click();
  await expect(parent.getByText("Please accept our privacy policy")).toHaveCount(0);
  await admin.reload();
  await expect(admin.getByText(SEED.emails.parent, { exact: true })).toHaveCount(0);

  await parent.goto(`/parent/children/${CHILD.id}`);
  await parent.waitForLoadState("networkidle");
  await parent.getByRole("link", { name: "Get a copy" }).click();
  const copy = parent.getByTestId("child-copy");
  await expect(copy).toContainText(CHILD.admissionNumber);
  await expect(copy).toContainText("Ngozi Adeyemi");

  const ask = async () => {
    await parent.goto(`/parent/children/${CHILD.id}`);
    await parent.waitForLoadState("networkidle");
    await parent.getByRole("button", { name: "Ask the school to delete this" }).click();
    await parent.getByRole("button", { name: "Ask the school", exact: true }).click();
    await expect(parent.getByTestId("child-information")).toContainText("still has to decide");
    await admin.goto("/admin/privacy");
    await admin.waitForLoadState("networkidle");
    await expect(admin.getByTestId("deletion-requests")).toContainText(name);
  };

  await ask();
  await admin.getByRole("button", { name: "Keep records" }).click();
  await admin.getByLabel("Reason").fill("We need them for a hearing.");
  await admin.getByRole("button", { name: "Send answer" }).click();
  await expect(admin.getByTestId("deletion-answers")).toContainText(name);
  await parent.reload();
  await expect(parent.getByTestId("child-information")).toContainText("We need them for a hearing.");

  await ask();
  await admin.getByRole("button", { name: "Delete records" }).click();
  await admin.getByRole("button", { name: "Delete for good" }).click();
  await expect(admin.getByTestId("deletion-answers")).toContainText("Records deleted");
  expect(countRows(`public.students where id = '${CHILD.id}'`)).toBe(0);
  await parent.goto("/parent/dashboard");
  await expect(parent.getByText("No children linked yet")).toBeVisible();
});
