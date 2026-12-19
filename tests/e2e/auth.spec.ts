import { test, expect } from "@playwright/test";
import { SEED } from "./seed-ids";
import { followEmailLink, login, resetDb, sql } from "./helpers";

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

  await followEmailLink(page, SEED.emails.teacher);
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

  await followEmailLink(page, SEED.emails.teacher2);
  await expect(page).toHaveURL(/\/auth\/reset/);
  await page.locator('input[name="password"]').fill("NewPassword456!");
  await page.locator('input[name="confirm"]').fill("NewPassword456!");
  await page.getByRole("button", { name: /set password|save/i }).click();
  await expect(page.getByText("Your account is not active. Contact your school administrator.")).toBeVisible();

  await page.goto("/teacher/dashboard");
  await expect(page).toHaveURL(/\/auth\/login/);
});

test("open redirect with control characters is blocked", async ({ page }) => {
  await page.goto("/auth/login?next=/%09/evil.com");
  await login(page, SEED.emails.admin); // teacher's password was changed by the reset test above
  await expect(page).toHaveURL(/localhost:3100\/admin\/dashboard/);
});

test("pages cannot be framed by other sites", async ({ page }) => {
  const res = await page.goto("/auth/login");
  expect(res?.headers()["x-frame-options"]).toBe("DENY");
  expect(res?.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
});

test("the content security policy blocks scripts and connections to other sites", async ({ page }) => {
  await page.goto("/auth/login");
  const blocked = await page.evaluate(async () => {
    const scriptBlocked = await new Promise<boolean>((resolve) => {
      const script = document.createElement("script");
      script.src = "https://evil.example/x.js";
      document.addEventListener("securitypolicyviolation", (e) => resolve(e.blockedURI.startsWith("https://evil.example")), { once: true });
      script.onload = () => resolve(false);
      document.head.append(script);
    });
    const violation = new Promise<string>((resolve) =>
      document.addEventListener("securitypolicyviolation", (e) => resolve(e.effectiveDirective), { once: true }),
    );
    await fetch("https://evil.example/steal").catch(() => null);
    return { scriptBlocked, fetchBlockedBy: await violation };
  });
  expect(blocked).toEqual({ scriptBlocked: true, fetchBlockedBy: "connect-src" });
});

test("ten failed sign-ins lock that email for 15 minutes, even with the right password", async ({ page }) => {
  for (let i = 0; i < 10; i++) {
    await page.goto("/auth/login"); // clears the previous attempt's message
    await login(page, SEED.emails.parent2, `wrong-password-${i}`);
    await expect(page.getByText("Incorrect email or password.")).toBeVisible();
  }
  await page.goto("/auth/login");
  await login(page, SEED.emails.parent2);
  await expect(page.getByText(/too many sign-in attempts/i)).toBeVisible();
  await expect(page).toHaveURL(/\/auth\/login/);
});

test("a fourth reset request for one email within an hour is refused", async ({ page }) => {
  for (let i = 0; i < 3; i++) {
    await page.goto("/auth/forgot");
    await page.locator('input[name="email"]').fill("nobody@stjude.test");
    await page.getByRole("button", { name: /send/i }).click();
    await expect(page.getByText(/if an account exists/i)).toBeVisible();
  }
  await page.goto("/auth/forgot");
  await page.locator('input[name="email"]').fill("nobody@stjude.test");
  await page.getByRole("button", { name: /send/i }).click();
  await expect(page.getByText(/too many reset requests/i)).toBeVisible();
});
