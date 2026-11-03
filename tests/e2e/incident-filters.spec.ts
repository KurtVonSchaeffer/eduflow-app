import { readFileSync } from "node:fs";
import { test, expect, type Page } from "@playwright/test";
import { SEED } from "./seed-ids";
import { login, resetDb, sql } from "./helpers";

test.beforeAll(() => {
  resetDb();
  // Fixtures on Gabe Green (students[6], SJA-007, class 1: taught by `teacher`), inserted as postgres.
  const gabe = SEED.students[6].id;
  const row = (title: string, type: string, by: string, when: string) =>
    `('${SEED.school}', '${gabe}', '${by}', '${type}', 'low', '${title}', 'Staff-only notes for ${title}.', ${when}, 'submitted')`;
  sql(`insert into public.incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, status) values
    ${row("Filter fixture health recent", "health", SEED.users.teacher, "now() - interval '2 hours'")},
    ${row("Filter fixture positive recent", "positive", SEED.users.teacher, "now() - interval '3 hours'")},
    ${row("Filter fixture health old", "health", SEED.users.teacher, "now() - interval '40 days'")},
    ${row("Filter fixture other teacher", "health", SEED.users.teacher2, "now() - interval '1 hour'")};`);
});

/** A SAST calendar date `daysAgo` days before today. */
function sastDate(daysAgo: number): string {
  return new Date(Date.now() + 2 * 3_600_000 - daysAgo * 86_400_000).toISOString().slice(0, 10);
}

async function openMoreFilters(page: Page) {
  const details = page.locator("details", { hasText: "More filters" });
  if (!(await details.evaluate((d) => (d as HTMLDetailsElement).open))) await page.getByText("More filters").click();
}

function titles(page: Page) {
  return page.getByRole("listitem").getByRole("link");
}

test("admin narrows the list by learner, type and date", async ({ page }) => {
  await login(page, SEED.emails.admin);
  await expect(page).toHaveURL(/\/admin\/dashboard/);
  await page.goto("/admin/incidents?view=all");

  await page.getByRole("searchbox", { name: "Search by learner" }).fill("SJA-007");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page).toHaveURL(/q=SJA-007/i);
  await expect(page.getByTestId("incident-count")).toHaveText("4 incidents match these filters");

  await openMoreFilters(page);
  await page.getByLabel("Type", { exact: true }).selectOption({ label: "Health" });
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page.getByTestId("incident-count")).toHaveText("3 incidents match these filters");

  await openMoreFilters(page);
  await page.getByLabel("From", { exact: true }).fill(sastDate(7));
  await page.getByLabel("To", { exact: true }).fill(sastDate(0));
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page.getByTestId("incident-count")).toHaveText("2 incidents match these filters");
  await expect(titles(page).filter({ hasText: "Filter fixture health recent" })).toBeVisible();
  await expect(titles(page).filter({ hasText: "Filter fixture other teacher" })).toBeVisible();
  await expect(titles(page).filter({ hasText: "Filter fixture health old" })).toHaveCount(0);
  await expect(titles(page).filter({ hasText: "Filter fixture positive recent" })).toHaveCount(0);

  await page.getByRole("link", { name: "Clear filters" }).click();
  await expect(page).toHaveURL(/\/admin\/incidents\?view=all$/);
  await expect(page.getByTestId("incident-count")).not.toContainText("match");
});

test("admin exports the filtered incidents and the export is audited", async ({ page }) => {
  await login(page, SEED.emails.admin);
  await expect(page).toHaveURL(/\/admin\/dashboard/);
  await page.goto(`/admin/incidents?view=all&q=sja-007&type=health&from=${sastDate(7)}&to=${sastDate(0)}`);
  await expect(page.getByTestId("incident-count")).toHaveText("2 incidents match these filters");

  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Export CSV" }).click()]);
  expect(download.suggestedFilename()).toMatch(/^eduflow-incidents-\d{4}-\d{2}-\d{2}\.csv$/);
  const csv = readFileSync((await download.path())!, "utf8");
  expect(csv.charCodeAt(0)).toBe(0xfeff);
  const lines = csv.slice(1).split("\r\n").filter(Boolean);
  expect(lines[0]).toMatch(/^Occurred at,Learner,Admission number,/);
  expect(lines).toHaveLength(3);
  expect(lines.slice(1).every((l) => l.includes("Gabe Green") && l.includes("SJA-007") && l.includes(",Health,"))).toBe(true);
  expect(csv).toContain("Filter fixture health recent");
  expect(csv).not.toContain("Filter fixture health old");

  const audit = JSON.parse(
    sql(`select details from public.audit_log where action = 'incidents.exported' and actor_id = '${SEED.users.admin}' order by id desc limit 1;`),
  );
  expect(audit).toMatchObject({ rows: 2, filters: { q: "sja-007", type: "health", status: "all" } });
});

test("teacher filters only their own entries and cannot reach the export", async ({ page }) => {
  await login(page, SEED.emails.teacher);
  await expect(page).toHaveURL(/\/teacher\/dashboard/);
  await page.goto("/teacher/incidents?q=sja-007");
  await expect(page.getByTestId("incident-count")).toHaveText("3 incidents match these filters");
  await expect(titles(page).filter({ hasText: "Filter fixture other teacher" })).toHaveCount(0);

  const before = Number(sql(`select count(*) from public.audit_log where action = 'incidents.exported';`));
  const res = await page.request.get("/admin/incidents/export", { maxRedirects: 0 });
  expect(res.status()).not.toBe(200);
  expect(res.headers()["content-type"] ?? "").not.toContain("text/csv");
  expect(Number(sql(`select count(*) from public.audit_log where action = 'incidents.exported';`))).toBe(before);
});
