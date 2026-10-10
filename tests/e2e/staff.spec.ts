import { test, expect, type Page } from "@playwright/test";
import { SEED } from "./seed-ids";
import { countRows, latestEmailLink, login, resetDb, sql } from "./helpers";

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
  await invitee.goto(await latestEmailLink(email));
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
