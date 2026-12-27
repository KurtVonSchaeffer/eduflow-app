import { test, expect, type Browser, type Page } from "@playwright/test";
import { SEED } from "./seed-ids";
import { MAILPIT, login, resetDb, sql, studentFirstName } from "./helpers";

type MailpitSummary = { ID: string; Subject: string; To: { Address: string }[] };

const CHILD = SEED.students[0]; // guarded by `parent`
let subject: string;

test.beforeAll(async () => {
  resetDb();
  await fetch(`${MAILPIT}/messages`, { method: "DELETE" }); // start with an empty inbox
  subject = `New update about ${studentFirstName(CHILD.admissionNumber)}`;
});

/** A submitted incident for the seed parent's child, inserted as postgres (fixture). */
function submittedIncident(title: string): string {
  return sql(`insert into public.incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, status)
    values ('${SEED.school}', '${CHILD.id}', '${SEED.users.teacher}', 'behavioural', 'low', '${title}',
            'Staff-only description for ${title}.', now() - interval '1 hour', 'submitted') returning id;`);
}

async function alertsTo(to: string): Promise<MailpitSummary[]> {
  const list = await fetch(`${MAILPIT}/messages?limit=200`).then((r) => r.json());
  return (list.messages ?? []).filter(
    (m: MailpitSummary) => m.Subject === subject && m.To.some((t) => t.Address.toLowerCase() === to.toLowerCase()),
  );
}

async function waitForAlerts(to: string, count: number) {
  await expect.poll(async () => (await alertsTo(to)).length, { timeout: 20_000 }).toBe(count);
}

async function signedIn(browser: Browser, email: string, home: RegExp): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await login(page, email);
  await expect(page).toHaveURL(home);
  return page;
}

async function approve(page: Page, id: string, summary: string) {
  await page.goto(`/admin/incidents/${id}`);
  await page.waitForLoadState("networkidle");
  const field = page.locator('textarea[name="parentSummary"]');
  await expect(field).toHaveValue(""); // never pre-filled
  await field.fill(summary);
  await page.getByRole("button", { name: /approve and share/i }).click();
  await expect(page.getByText("Shared with parents", { exact: true })).toBeVisible();
}

test("approving an update emails the linked parent once, without incident details", async ({ browser }) => {
  const title = "Alert check one";
  const summary = "Thabo lent a hand at break and tidied the reading corner unasked.";
  const id = submittedIncident(title);
  const admin = await signedIn(browser, SEED.emails.admin, /\/admin\/dashboard/);
  await approve(admin, id, summary);

  await waitForAlerts(SEED.emails.parent, 1);
  const [msg] = await alertsTo(SEED.emails.parent);
  const full = await fetch(`${MAILPIT}/message/${msg.ID}`).then((r) => r.json());
  const body = `${full.Subject}\n${full.Text ?? ""}\n${full.HTML ?? ""}`;
  expect(body).toContain(`/parent/children/${CHILD.id}`);
  expect(body).toContain("/parent/settings");
  expect(body).toContain("Sign in to EduFlow to read it.");
  expect(body).not.toContain("Thabo lent a hand");
  expect(body).not.toContain(title);
  expect(body).not.toContain("Staff-only description");

  await expect(async () => {
    await admin.reload();
    await expect(admin.getByTestId("parents-emailed")).toHaveText("Parents emailed: 1", { timeout: 2_000 });
  }).toPass({ timeout: 20_000 });
  expect(sql(`select count(*) from public.incident_notifications where incident_id = '${id}' and status = 'sent';`)).toBe("1");
});

test("approving the same update again does not email twice", async ({ browser }) => {
  const id = submittedIncident("Alert check two");
  const admin = await signedIn(browser, SEED.emails.admin, /\/admin\/dashboard/);
  await approve(admin, id, "A short note for the family.");
  await waitForAlerts(SEED.emails.parent, 2);

  // The UI never offers a second approval; force the incident back to review as postgres to exercise it.
  sql(`update public.incidents set status = 'submitted' where id = '${id}';`);
  await approve(admin, id, "A short note for the family.");
  await admin.waitForTimeout(5_000); // give the after() job time to run
  expect(await alertsTo(SEED.emails.parent)).toHaveLength(2);
  expect(sql(`select count(*) from public.incident_notifications where incident_id = '${id}';`)).toBe("1");
});

test("a parent who turns alerts off gets no email", async ({ browser }) => {
  // parent2 also guards the child, with alerts on, so their email shows the job has run.
  sql(`insert into public.guardianships (parent_id, student_id) values ('${SEED.users.parent2}', '${CHILD.id}') on conflict do nothing;`);

  const parent = await signedIn(browser, SEED.emails.parent, /\/parent\/dashboard/);
  await parent.getByRole("link", { name: "Settings" }).filter({ visible: true }).first().click();
  await expect(parent).toHaveURL(/\/parent\/settings$/);
  await parent.waitForLoadState("networkidle");
  const box = parent.getByRole("checkbox", { name: /email me when there is something new from school/i });
  await expect(box).toBeChecked();
  await box.uncheck();
  await parent.getByRole("button", { name: "Save", exact: true }).click();
  await expect(parent.getByTestId("my-email-alerts").getByRole("status")).toContainText("We will not email you");
  expect(sql(`select email_alerts from public.profiles where id = '${SEED.users.parent}';`)).toBe("f");

  const before = (await alertsTo(SEED.emails.parent)).length;
  const admin = await signedIn(browser, SEED.emails.admin, /\/admin\/dashboard/);
  await approve(admin, submittedIncident("Alert check three"), "Another short note for the family.");
  await waitForAlerts(SEED.emails.parent2, 1);
  expect(await alertsTo(SEED.emails.parent)).toHaveLength(before);
});

test("no parent is emailed when the school switches alerts off", async ({ browser }) => {
  const admin = await signedIn(browser, SEED.emails.admin, /\/admin\/dashboard/);
  await admin.getByRole("link", { name: "Settings" }).filter({ visible: true }).first().click();
  await expect(admin).toHaveURL(/\/admin\/settings$/);
  await admin.waitForLoadState("networkidle");
  const box = admin.getByRole("checkbox", { name: /email parents about updates, photos, messages, homework and fees/i });
  await expect(box).toBeChecked();
  await box.uncheck();
  // The admin's own alerts form above has a Save button too.
  await admin.getByTestId("school-email-alerts").getByRole("button", { name: "Save", exact: true }).click();
  await expect(admin.getByTestId("school-email-alerts").getByRole("status")).toContainText("Parents will not be emailed");
  expect(sql(`select parent_email_alerts from public.schools where id = '${SEED.school}';`)).toBe("f");

  const parent2Before = (await alertsTo(SEED.emails.parent2)).length;
  const id = submittedIncident("Alert check four");
  await approve(admin, id, "One more short note for the family.");
  await admin.waitForTimeout(8_000); // give the after() job time to run
  expect(await alertsTo(SEED.emails.parent2)).toHaveLength(parent2Before);
  expect(sql(`select count(*) from public.incident_notifications where incident_id = '${id}';`)).toBe("0");
  await expect(admin.getByTestId("parents-emailed")).toHaveText("Parents emailed: 0");
});
