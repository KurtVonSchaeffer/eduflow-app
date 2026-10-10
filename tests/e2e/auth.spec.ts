import { test, expect } from "@playwright/test";
import { SEED } from "./seed-ids";
import { latestEmailLink, login, resetDb, sql } from "./helpers";

test.beforeAll(() => resetDb());

test("login returns to next", async ({ page }) => {
  await page.goto("/teacher/incidents");
  await expect(page).toHaveURL(/\/auth\/login\?next=%2Fteacher%2Fincidents/);
  await login(page, SEED.emails.teacher);
  await expect(page).toHaveURL(/\/teacher\/incidents$/);
});

test("wrong password shows error", async ({ page }) => {
  await login(page, SEED.emails.teacher, "nope-nope-nope");
  await expect(page.getByText("Incorrect email or password.")).toBeVisible();
});

test("parent login lands on parent dashboard", async ({ page }) => {
  await login(page, SEED.emails.parent);
  await expect(page).toHaveURL(/\/parent\/dashboard/);
});

test("open redirect blocked", async ({ page }) => {
  await page.goto("/auth/login?next=//evil.com");
  await page.locator('input[name="email"]').fill(SEED.emails.teacher);
  await page.locator('input[name="password"]').fill("Password123!");
  await page.getByRole("button", { name: /sign in/i }).click();
  await page.waitForURL(/localhost:3100/);
  expect(new URL(page.url()).hostname).toBe("localhost");
});

test("password reset flow", async ({ page }) => {
  await page.goto("/auth/forgot");
  await page.locator('input[name="email"]').fill(SEED.emails.teacher);
  await page.getByRole("button", { name: /send/i }).click();
  await expect(page.getByText(/if an account exists/i)).toBeVisible();

  const link = await latestEmailLink(SEED.emails.teacher);
  await page.goto(link);
  await expect(page).toHaveURL(/\/auth\/reset/);
  await page.locator('input[name="password"]').fill("NewPassword456!");
  await page.locator('input[name="confirm"]').fill("NewPassword456!");
  await page.getByRole("button", { name: /set password|save/i }).click();
  await expect(page).toHaveURL(/\/teacher\/dashboard/);

  await page.context().clearCookies();
  await login(page, SEED.emails.teacher, "NewPassword456!");
  await expect(page).toHaveURL(/\/teacher\/dashboard/);
});

test("deactivated user who resets password is not left signed in", async ({ page }) => {
  sql(`update public.profiles set status = 'deactivated' where email = '${SEED.emails.teacher2}';`);
  await page.goto("/auth/forgot");
  await page.locator('input[name="email"]').fill(SEED.emails.teacher2);
  await page.getByRole("button", { name: /send/i }).click();
  await expect(page.getByText(/if an account exists/i)).toBeVisible();

  await page.goto(await latestEmailLink(SEED.emails.teacher2));
  await expect(page).toHaveURL(/\/auth\/reset/);
  await page.locator('input[name="password"]').fill("NewPassword456!");
  await page.locator('input[name="confirm"]').fill("NewPassword456!");
  await page.getByRole("button", { name: /set password|save/i }).click();
  await expect(page.getByText("Your account is not active. Contact your school administrator.")).toBeVisible();

  await page.goto("/teacher/dashboard");
  await expect(page).toHaveURL(/\/auth\/login/);
});
