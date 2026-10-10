import { test, expect, type Page } from "@playwright/test";
import { SEED } from "./seed-ids";
import { countRows, generateCodeFor, latestEmailLink, login, resetDb, studentFirstName } from "./helpers";

const GENERIC_CODE_ERROR = "Invalid or expired link code.";
const EXISTING_ACCOUNT = "We could not create your account. If you already have one, sign in instead.";

test.beforeAll(() => resetDb());

async function fillSignup(page: Page, v: { name: string; email: string; password: string; code: string }) {
  await page.goto("/auth/signup");
  await page.waitForLoadState("networkidle");
  await page.locator('input[name="fullName"]').fill(v.name);
  await page.locator('input[name="email"]').fill(v.email);
  await page.locator('input[name="password"]').fill(v.password);
  await page.locator('input[name="code"]').fill(v.code);
  await page.getByRole("button", { name: /create|sign up|register/i }).click();
}

test("parent signs up with code", async ({ page }) => {
  const code = generateCodeFor("SJA-010");
  const email = "new.parent@stjude.test";
  await fillSignup(page, { name: "New Parent", email, password: "ParentPass123!", code });
  await expect(page.getByText(/check your email/i)).toBeVisible();

  await page.goto(await latestEmailLink(email));
  await expect(page).toHaveURL(/\/parent\/dashboard/);
  await page.goto("/parent/add-child");
  await expect(page.getByText(studentFirstName("SJA-010"))).toBeVisible();
});

test("bad code shows generic error and creates no user", async ({ page }) => {
  const before = countRows("auth.users");
  await fillSignup(page, { name: "Wrong Code", email: "wrong.code@stjude.test", password: "ParentPass123!", code: "SJA-ABC-DEF" });
  await expect(page.getByText(GENERIC_CODE_ERROR)).toBeVisible();
  expect(countRows("auth.users")).toBe(before);
});

test("duplicate email signup leaves no orphan", async ({ page }) => {
  const code = generateCodeFor("SJA-011");
  const counts = () => [countRows("auth.users"), countRows("public.profiles"), countRows("public.guardianships")];
  const before = counts();
  await fillSignup(page, { name: "Existing Parent", email: SEED.emails.parent, password: "ParentPass123!", code });
  await expect(page.getByText(EXISTING_ACCOUNT)).toBeVisible();
  expect(counts()).toEqual(before);
});

test("add child with second code", async ({ page }) => {
  const code = generateCodeFor("SJA-002");
  await login(page, SEED.emails.parent);
  await expect(page).toHaveURL(/\/parent\/dashboard/);
  await page.goto("/parent/add-child");
  await page.waitForLoadState("networkidle");
  await page.locator('input[name="code"]').fill(code.toLowerCase().replace(/-/g, " "));
  await page.getByRole("button", { name: /add child|link/i }).click();
  await expect(page.getByText(new RegExp(`${studentFirstName("SJA-002")}.*linked`, "i"))).toBeVisible();
  await expect(page.getByText(studentFirstName("SJA-001")).first()).toBeVisible();
  await expect(page.getByText(studentFirstName("SJA-002")).first()).toBeVisible();
});
