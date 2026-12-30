import { test, expect, type Browser, type Page } from "@playwright/test";
import { SEED } from "./seed-ids";
import { countRows, login, resetDb } from "./helpers";

test.beforeAll(() => resetDb());

async function signedIn(browser: Browser, email: string, home: RegExp): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await login(page, email);
  await expect(page).toHaveURL(home);
  await page.waitForLoadState("networkidle");
  return page;
}

test("a super-admin suspends a school, which can then only read, and restores it", async ({ browser }) => {
  test.slow(); // four people
  const boss = await signedIn(browser, SEED.emails.superAdmin, /\/super-admin\/dashboard/);
  await boss.goto(`/super-admin/schools/${SEED.school}`);
  await boss.waitForLoadState("networkidle");

  // Two weeks' warning by default: staff are told, and everything still works.
  await boss.getByRole("button", { name: "Suspend school" }).click();
  await expect(boss.getByRole("heading", { name: "Suspension planned" })).toBeVisible();
  const teacher = await signedIn(browser, SEED.emails.teacher, /\/teacher\/dashboard/);
  await expect(teacher.getByTestId("view-only-notice")).toContainText("becomes view-only on");
  await boss.getByRole("button", { name: "Restore school" }).click();

  // From today.
  const date = boss.getByLabel("View-only from");
  await date.fill((await date.getAttribute("min"))!);
  await boss.getByRole("button", { name: "Suspend school" }).click();
  await expect(boss.getByRole("heading", { name: "This school is suspended" })).toBeVisible();

  const saveDraft = async () => {
    await teacher.goto("/teacher/incidents/new");
    await teacher.waitForLoadState("networkidle");
    await teacher.locator('select[name="studentId"]').selectOption(SEED.students[0].id);
    await teacher.locator('input[name="title"]').fill("Late for class");
    await teacher.locator('textarea[name="description"]').fill("Arrived twenty minutes late without a note.");
    await teacher.getByRole("button", { name: /save draft/i }).click();
  };
  const incidents = countRows("public.incidents");
  await saveDraft();
  await expect(teacher.getByTestId("view-only-notice")).toContainText("Your school is view-only.");
  await expect(teacher.getByText("Your school is view-only at the moment, so nothing can be added or changed.")).toBeVisible();
  await expect(teacher).toHaveURL(/\/incidents\/new/);
  expect(countRows("public.incidents")).toBe(incidents);

  const admin = await signedIn(browser, SEED.emails.admin, /\/admin\/dashboard/);
  await admin.goto("/admin/staff");
  await admin.waitForLoadState("networkidle");
  await admin.locator('input[name="fullName"]').fill("New Teacher");
  await admin.locator('input[name="email"]').fill("suspended.invite@stjude.test");
  await admin.getByRole("button", { name: /send invite/i }).click();
  await expect(admin.getByText("Your school is view-only at the moment, so nothing can be added or changed.")).toBeVisible();
  expect(countRows("public.profiles where email = 'suspended.invite@stjude.test'")).toBe(0);

  const parent = await signedIn(browser, SEED.emails.parent, /\/parent\/dashboard/);
  await expect(parent.getByTestId("view-only-notice")).toContainText("EduFlow is view-only for your school");

  await boss.getByRole("button", { name: "Restore school" }).click();
  await expect(boss.getByRole("button", { name: "Suspend school" })).toBeVisible();
  await saveDraft();
  await expect(teacher).toHaveURL(/\/teacher\/incidents\/[0-9a-f-]{36}$/);
});

test("the CRM suspends and restores a school with its key", async ({ browser, request }) => {
  process.loadEnvFile(".env.local");
  const headers = { authorization: `Bearer ${process.env.CRM_API_KEY}` };
  const url = `/api/crm/schools/${SEED.school}`;
  expect((await request.patch(url, { data: { readOnlyFrom: null } })).status()).toBe(401);

  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Johannesburg" }).format(new Date());
  const suspended = await request.patch(url, { headers, data: { readOnlyFrom: today } });
  expect(suspended.status()).toBe(200);
  const { schools } = await (await request.get("/api/crm/schools", { headers })).json();
  expect(schools).toContainEqual(expect.objectContaining({ id: SEED.school, status: "suspended", readOnlyFrom: today }));
  const teacher = await signedIn(browser, SEED.emails.teacher, /\/teacher\/dashboard/);
  await expect(teacher.getByTestId("view-only-notice")).toContainText("Your school is view-only.");

  expect(await (await request.patch(url, { headers, data: { readOnlyFrom: null } })).json()).toMatchObject({ status: "active", readOnlyFrom: null });
  await teacher.reload();
  await expect(teacher.getByTestId("view-only-notice")).toHaveCount(0);
});
