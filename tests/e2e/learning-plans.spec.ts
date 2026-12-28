import { test, expect, type Browser, type Page } from "@playwright/test";
import { SEED } from "./seed-ids";
import { login, resetDb } from "./helpers";

const PDF = Buffer.from("%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n");

test.beforeAll(() => resetDb());

async function signedIn(browser: Browser, email: string, home: RegExp): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await login(page, email);
  await expect(page).toHaveURL(home);
  return page;
}

test("a teacher keeps a plan, shares it, and only staff can open it", async ({ browser }) => {
  test.slow(); // three people
  const owner = await signedIn(browser, SEED.emails.teacher, /\/teacher\/dashboard/);
  await owner.getByRole("link", { name: "Learning plans" }).click();
  await expect(owner).toHaveURL(/\/teacher\/plans/);
  await owner.waitForLoadState("networkidle");
  await owner.getByRole("button", { name: "Add plan" }).click();
  const dialog = owner.getByRole("dialog");
  await dialog.getByLabel("File").setInputFiles({ name: "fake.pdf", mimeType: "application/pdf", buffer: Buffer.from("not a pdf") });
  await dialog.getByLabel("Name").fill("Fractions");
  await dialog.getByLabel("Subject").fill("Maths");
  await dialog.getByLabel("Grade").selectOption("5");
  await dialog.getByRole("button", { name: "Add plan" }).click();
  await expect(dialog.getByText(/^Only PDF, Word/)).toBeVisible();
  await expect(dialog.getByLabel("Name")).toHaveValue("Fractions"); // what was typed stays
  await dialog.getByLabel("File").setInputFiles({ name: "fractions.pdf", mimeType: "application/pdf", buffer: PDF });
  await dialog.getByRole("button", { name: "Add plan" }).click();
  await expect(owner.getByTestId("plans")).toContainText("Only you");

  const colleague = await signedIn(browser, SEED.emails.teacher2, /\/teacher\/dashboard/);
  await colleague.goto("/teacher/plans");
  await expect(colleague.getByText("No learning plans yet")).toBeVisible();
  await owner.getByRole("button", { name: "Share Fractions" }).click();
  await expect(owner.getByTestId("plans")).toContainText("Shared");
  await colleague.goto("/teacher/plans?q=maths&grade=5");
  const link = colleague.getByRole("link", { name: "Download Fractions" });
  const href = (await link.getAttribute("href"))!;
  const file = await colleague.request.get(href);
  expect(file.status()).toBe(200);
  expect(await file.body()).toEqual(PDF);
  await expect(colleague.getByRole("button", { name: "Remove Fractions" })).toHaveCount(0);

  const parent = await signedIn(browser, SEED.emails.parent, /\/parent\/dashboard/);
  expect((await parent.request.get(href)).status()).toBe(403);

  await owner.getByRole("button", { name: "Remove Fractions" }).click();
  await owner.getByRole("dialog").getByRole("button", { name: "Remove" }).click();
  await expect(owner.getByText("No learning plans yet")).toBeVisible();
  expect((await colleague.request.get(href)).status()).toBe(403);
});
