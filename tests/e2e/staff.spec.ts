import { test, expect, type Page } from "@playwright/test";
import { SEED, SEED_TOTP_SECRET } from "./seed-ids";
import { countRows, enterTwoFactorCode, followEmailLink, login, resetDb, sql } from "./helpers";
import { totp } from "./totp";

test.beforeAll(() => resetDb());

function staffRow(page: Page, email: string) {
  return page.getByRole("row").filter({ hasText: email });
}

async function invite(page: Page, v: { name: string; email: string; role?: "teacher" | "admin" }) {
  await page.locator('input[name="fullName"]').fill(v.name);
  await page.locator('input[name="email"]').fill(v.email);
  if (v.role) await page.locator('select[name="role"]').selectOption(v.role);
  await page.getByRole("button", { name: /send invite/i }).click();
}

async function openStaffAsAdmin(page: Page) {
  await login(page, SEED.emails.admin);
  await expect(page).toHaveURL(/\/admin\/dashboard/);
  await page.goto("/admin/staff");
  await page.waitForLoadState("networkidle");
}

test("admin invites teacher who accepts", async ({ page, browser }) => {
  const email = "newteacher@stjude.test";
  await openStaffAsAdmin(page);
  await invite(page, { name: "New Teacher", email, role: "teacher" });
  await expect(staffRow(page, email)).toContainText("Invited");

  const invitee = await browser.newPage();
  await followEmailLink(invitee, email);
  await expect(invitee).toHaveURL(/\/auth\/set-password/);
  await invitee.locator('input[name="password"]').fill("TeacherPass123!");
  await invitee.locator('input[name="confirm"]').fill("TeacherPass123!");
  await invitee.getByRole("button", { name: /set password|save/i }).click();
  await expect(invitee).toHaveURL(/\/teacher\/dashboard/);
  await invitee.close();

  await page.reload();
  await expect(staffRow(page, email)).toContainText("Active");
});

test("cancel invite removes user", async ({ page }) => {
  const email = "cancel.me@stjude.test";
  await openStaffAsAdmin(page);
  await invite(page, { name: "Cancel Me", email });
  await expect(staffRow(page, email)).toContainText("Invited");
  await staffRow(page, email).getByRole("button", { name: /cancel invite/i }).click();
  await expect(staffRow(page, email)).toHaveCount(0);
  expect(countRows(`auth.users where email = '${email}'`)).toBe(0);
});

test("admin cannot invite into another school", async ({ page }) => {
  const other = "00000000-0000-4000-8000-000000000099";
  sql(`insert into public.schools (id, name, slug, link_code_prefix) values ('${other}', 'Other School', 'other-school', 'OTH') on conflict do nothing;`);
  const email = "tamper@stjude.test";
  await openStaffAsAdmin(page);
  await page.evaluate((schoolId) => {
    const form = document.querySelector("form#invite-staff")!;
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = "schoolId";
    input.value = schoolId;
    form.appendChild(input);
  }, other);
  await invite(page, { name: "Tamper", email });
  await expect(staffRow(page, email)).toContainText("Invited");
  expect(sql(`select school_id from public.profiles where email = '${email}';`)).toBe(SEED.school);
});

test("deactivated teacher cannot sign in", async ({ page }) => {
  await openStaffAsAdmin(page);
  await staffRow(page, SEED.emails.teacher2).getByRole("button", { name: /^deactivate$/i }).click();
  await expect(staffRow(page, SEED.emails.teacher2)).toContainText("Deactivated");

  await page.context().clearCookies();
  await login(page, SEED.emails.teacher2);
  await expect(page.getByText("Your account is not active. Contact your school administrator.")).toBeVisible();
});

test("super-admin creates school and invites its admin", async ({ page }) => {
  await login(page, SEED.emails.superAdmin);
  await expect(page).toHaveURL(/\/super-admin\/dashboard/);
  await page.waitForLoadState("networkidle");
  await page.locator('input[name="name"]').fill("Hillcrest Primary");
  await page.locator('input[name="slug"]').fill("hillcrest-primary");
  await page.locator('input[name="linkCodePrefix"]').fill("HCP");
  await page.getByRole("button", { name: /create school/i }).click();

  await page.getByRole("link", { name: "Hillcrest Primary" }).click();
  await expect(page).toHaveURL(/\/super-admin\/schools\//);
  await page.waitForLoadState("networkidle");
  const email = "head@hillcrest.test";
  await invite(page, { name: "Head Teacher", email, role: "admin" });
  await expect(staffRow(page, email)).toContainText("Invited");
  expect(sql(`select p.role || ':' || s.slug from public.profiles p join public.schools s on s.id = p.school_id where p.email = '${email}';`)).toBe(
    "admin:hillcrest-primary",
  );
});

async function passwordOnly(page: Page, email: string) {
  await page.goto("/auth/login");
  await page.waitForLoadState("networkidle");
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill("Password123!");
  await page.getByRole("button", { name: /sign in/i }).click();
  await expect(page).toHaveURL(/\/auth\/two-factor/);
  await page.waitForLoadState("networkidle");
}

test("an admin's password alone opens nothing", async ({ page }) => {
  await passwordOnly(page, SEED.emails.admin);
  await page.goto("/admin/students");
  await expect(page).toHaveURL(/\/auth\/two-factor\?next=%2Fadmin%2Fstudents/);
  expect((await page.request.get("/admin/students/import/template", { maxRedirects: 0 })).status()).toBe(307);

  await page.waitForLoadState("networkidle");
  await page.locator('input[name="code"]').fill(totp("AAAAAAAAAAAAAAAA"));
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText(/that code is not right/i)).toBeVisible();

  await enterTwoFactorCode(page);
  await expect(page).toHaveURL(/\/admin\/students/);
});

test("an admin with two-factor can reset a forgotten password after entering a code", async ({ page }) => {
  await page.goto("/auth/forgot");
  await page.locator('input[name="email"]').fill(SEED.emails.admin);
  await page.getByRole("button", { name: /send/i }).click();
  await expect(page.getByText(/if an account exists/i)).toBeVisible();
  await followEmailLink(page, SEED.emails.admin);
  await expect(page).toHaveURL(/\/auth\/two-factor/);
  await page.waitForLoadState("networkidle");
  await page.locator('input[name="code"]').fill(totp(SEED_TOTP_SECRET));
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL(/\/auth\/reset/);
  await page.locator('input[name="password"]').fill("Password123!New");
  await page.locator('input[name="confirm"]').fill("Password123!New");
  await page.getByRole("button", { name: /set password/i }).click();
  await expect(page).toHaveURL(/\/admin\/dashboard/);
  sql(`update auth.users set encrypted_password = extensions.crypt('Password123!', extensions.gen_salt('bf')) where email = '${SEED.emails.admin}';`);
});

test("after a lost phone, a reset lets the admin set up a new authenticator", async ({ page, browser }) => {
  await login(page, SEED.emails.superAdmin);
  await page.goto(`/super-admin/schools/${SEED.school}`);
  await page.waitForLoadState("networkidle");
  page.on("dialog", (dialog) => dialog.accept());
  await staffRow(page, SEED.emails.admin).getByRole("button", { name: "Reset two-factor" }).click();
  await expect(page.getByText(/will set up two-factor sign-in again/i)).toBeVisible();
  expect(sql("select count(*) from public.audit_log where action = 'profile.two_factor_reset';")).toBe("1");

  const admin = await browser.newPage();
  await passwordOnly(admin, SEED.emails.admin);
  await admin.getByRole("button", { name: /set up two-factor/i }).click();
  await expect(admin.getByAltText(/qr code/i)).toBeVisible();
  const key = (await admin.getByTestId("two-factor-key").textContent())!;
  await enterTwoFactorCode(admin, key);
  await expect(admin).toHaveURL(/\/admin\/dashboard/);
  await admin.close();
});
