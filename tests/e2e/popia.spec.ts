import { test, expect } from "@playwright/test";
import { SEED } from "./seed-ids";
import { login, resetDb, sql } from "./helpers";

test.beforeAll(() => resetDb());

const child = SEED.students[0];

test("privacy notice covers collection, retention and storage outside South Africa", async ({ page }) => {
  await page.goto("/privacy");
  await expect(page.getByRole("heading", { name: "Privacy notice" })).toBeVisible();
  await expect(page.getByText(/outside South Africa/i)).toBeVisible();
  await expect(page.getByText(/deletion request/i)).toBeVisible();
  await expect(page.getByText(/parent or guardian records consent/i)).toBeVisible();
});

test("parent can export a child's data and request deletion; admin can action it", async ({ page }) => {
  await login(page, SEED.emails.parent);
  await expect(page).toHaveURL(/\/parent\/dashboard/);
  await page.goto(`/parent/children/${child.id}`);
  await expect(page.getByTestId("consent-status")).toContainText("Consent recorded");

  const exportRes = await page.request.get(`/parent/children/${child.id}/export`);
  expect(exportRes.status()).toBe(200);
  const body = await exportRes.json();
  expect(body.learner.first_name).toBeTruthy();
  expect(body.learner.id).toBe(child.id);
  expect(body.incidents).toBeUndefined();
  expect(JSON.stringify(body)).not.toContain("description");
  expect(JSON.stringify(body)).not.toContain("review_note");

  await page.getByTestId("request-deletion").click();
  await expect(page.getByTestId("deletion-pending")).toBeVisible();

  await page.context().clearCookies();
  await login(page, SEED.emails.admin);
  await expect(page).toHaveURL(/\/admin\/dashboard/);
  await page.goto("/admin/privacy");
  await expect(page.getByText(child.admissionNumber)).toBeVisible();
  await page.getByTestId(`action-deletion-${child.admissionNumber}`).click();
  await page.getByTestId(`confirm-deletion-${child.admissionNumber}`).click();
  await expect(page.getByText("No deletion requests waiting.")).toBeVisible();

  expect(sql(`select first_name || last_name from public.students where id = '${child.id}';`)).toBe("DeletedLearner");
  expect(sql(`select count(*) from public.audit_log where action = 'dsr.deletion_actioned' and entity_id = '${child.id}';`)).toBe("1");
});

test("parent cannot export another family's child", async ({ page }) => {
  await login(page, SEED.emails.parent2);
  await expect(page).toHaveURL(/\/parent\/dashboard/);
  const res = await page.request.get(`/parent/children/${child.id}/export`);
  expect(res.status()).toBe(403);
});
