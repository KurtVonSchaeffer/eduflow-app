import { test, expect, type Page } from "@playwright/test";
import { SEED } from "./seed-ids";
import { countRows, generateCodeFor, followEmailLink, login, resetDb, sql, studentFirstName } from "./helpers";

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
  await page.getByRole("checkbox", { name: /privacy policy/i }).check();
  await page.getByRole("button", { name: /create|sign up|register/i }).click();
}

test("parent signs up with code", async ({ page }) => {
  const code = generateCodeFor("SJA-010");
  const email = "new.parent@stjude.test";
  await fillSignup(page, { name: "New Parent", email, password: "ParentPass123!", code });
  await expect(page.getByRole("heading", { name: /check your email/i })).toBeVisible();

  await followEmailLink(page, email);
  await expect(page).toHaveURL(/\/parent\/dashboard/);
  await page.goto("/parent/add-child");
  await expect(page.getByText(studentFirstName("SJA-010"))).toBeVisible();
});

test("consent failure rolls back signup and leaves the link code usable", async ({ page }) => {
  const code = generateCodeFor("SJA-014");
  const email = "consent.fail@stjude.test";
  sql(`insert into public.privacy_notices (version, summary, published_at)
       values ('2099-01-01', 'Temporary notice for rollback test.', now() + interval '1 day');`);
  try {
    await fillSignup(page, { name: "Consent Fail", email, password: "ParentPass123!", code });
    await expect(page.getByText(/consent could not be recorded/i)).toBeVisible();
    expect(countRows(`auth.users where email = '${email}'`)).toBe(0);
    expect(countRows(`public.profiles where email = '${email}'`)).toBe(0);
  } finally {
    sql(`delete from public.privacy_notices where version = '2099-01-01';`);
  }

  await fillSignup(page, { name: "Consent Fail", email, password: "ParentPass123!", code });
  await expect(page.getByRole("heading", { name: /check your email/i })).toBeVisible();
  expect(countRows(`auth.users where email = '${email}'`)).toBe(1);
  expect(
    Number(sql(`select count(*) from public.guardianships g
                join public.students s on s.id = g.student_id
                where s.admission_number = 'SJA-014';`)),
  ).toBe(1);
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
  await page.getByRole("checkbox", { name: /privacy policy/i }).check();
  await page.getByRole("button", { name: /add child|link/i }).click();
  await expect(page.getByText(new RegExp(`${studentFirstName("SJA-002")}.*linked`, "i"))).toBeVisible();
  await expect(page.getByText(studentFirstName("SJA-001")).first()).toBeVisible();
  await expect(page.getByText(studentFirstName("SJA-002")).first()).toBeVisible();
});

test("unconfirmed parent is told to confirm and gets a new link", async ({ page }) => {
  const code = generateCodeFor("SJA-012");
  const email = "unconfirmed.parent@stjude.test";
  await fillSignup(page, { name: "Slow Confirmer", email, password: "ParentPass123!", code });
  await expect(page.getByRole("heading", { name: /check your email/i })).toBeVisible();
  sql(`delete from public.link_code_attempts;`);

  await page.goto("/auth/login");
  await login(page, email, "ParentPass123!");
  await expect(page.getByText(/confirm your email/i)).toBeVisible();
  expect(Number(sql(`select count(*) from auth.users where email = '${email}' and email_confirmed_at is null;`))).toBe(1);
});

test("signup with a pending staff invite's email does not touch the invite", async ({ page, browser }) => {
  const staffEmail = "pending.invite@stjude.test";
  const admin = await browser.newPage();
  await login(admin, SEED.emails.admin);
  await expect(admin).toHaveURL(/\/admin\/dashboard/);
  await admin.goto("/admin/staff");
  await admin.waitForLoadState("networkidle");
  await admin.locator('input[name="fullName"]').fill("Pending Invite");
  await admin.locator('input[name="email"]').fill(staffEmail);
  await admin.getByRole("button", { name: /send invite/i }).click();
  await expect(admin.getByRole("row").filter({ hasText: staffEmail })).toContainText("Invited");
  await admin.close();

  const code = generateCodeFor("SJA-013");
  for (const email of [staffEmail, staffEmail.toUpperCase()]) {
    await fillSignup(page, { name: "Imposter", email, password: "ParentPass123!", code });
    await expect(page.getByText(EXISTING_ACCOUNT)).toBeVisible();
  }
  expect(sql(`select role || ':' || status from public.profiles where email = '${staffEmail}';`)).toBe("teacher:invited");
  expect(countRows(`auth.users where email = '${staffEmail}'`)).toBe(1);
});
