import { test, expect, type Browser, type Page } from "@playwright/test";
import { SEED } from "./seed-ids";
import { MAILPIT, login, resetDb, sql, studentFirstName } from "./helpers";

type MailpitSummary = { ID: string; Subject: string; To: { Address: string }[] };

const LEARNER = SEED.students[1]; // class 1, taught by `teacher`; guarded by nobody
const CHILD = SEED.students[0]; // guarded by `parent`
let learnerName: string;
let childName: string;

test.beforeAll(async () => {
  resetDb();
  await fetch(`${MAILPIT}/messages`, { method: "DELETE" }); // start with an empty inbox
  learnerName = studentFirstName(LEARNER.admissionNumber);
  childName = studentFirstName(CHILD.admissionNumber);
});

/** An incident reported by the seed teacher, inserted as postgres (fixture). */
function incident(title: string, status: "draft" | "submitted", studentId: string = LEARNER.id): string {
  return sql(`insert into public.incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, status)
    values ('${SEED.school}', '${studentId}', '${SEED.users.teacher}', 'behavioural', 'low', '${title}',
            'Staff-only description for ${title}.', now() - interval '1 hour', '${status}') returning id;`);
}

async function mailTo(to: string, subject: string): Promise<MailpitSummary[]> {
  const list = await fetch(`${MAILPIT}/messages?limit=200`).then((r) => r.json());
  return (list.messages ?? []).filter(
    (m: MailpitSummary) => m.Subject === subject && m.To.some((t) => t.Address.toLowerCase() === to.toLowerCase()),
  );
}

async function waitForMail(to: string, subject: string, count: number) {
  await expect.poll(async () => (await mailTo(to, subject)).length, { timeout: 20_000 }).toBe(count);
}

async function body(msg: MailpitSummary): Promise<string> {
  const full = await fetch(`${MAILPIT}/message/${msg.ID}`).then((r) => r.json());
  return `${full.Subject}\n${full.Text ?? ""}\n${full.HTML ?? ""}`;
}

async function signedIn(browser: Browser, email: string, home: RegExp): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await login(page, email);
  await expect(page).toHaveURL(home);
  return page;
}

test("a teacher submitting an update emails the admin, without incident details", async ({ browser }) => {
  const title = "Staff alert check one";
  const id = incident(title, "draft");
  const subject = `Update to review: ${learnerName}`;

  const teacher = await signedIn(browser, SEED.emails.teacher, /\/teacher\/dashboard/);
  await teacher.goto(`/teacher/incidents/${id}`);
  await teacher.waitForLoadState("networkidle");
  await teacher.getByRole("button", { name: /submit for review/i }).click();
  await expect(teacher.getByText("Awaiting review", { exact: true })).toBeVisible();

  await waitForMail(SEED.emails.admin, subject, 1);
  const text = await body((await mailTo(SEED.emails.admin, subject))[0]);
  expect(text).toContain(`Tom Teacher submitted an update about ${learnerName}. Sign in to review it.`);
  expect(text).toContain(`/admin/incidents/${id}`);
  expect(text).toContain("/admin/settings");
  expect(text).not.toContain(title);
  expect(text).not.toContain("Staff-only description");
  await expect
    .poll(() => sql(`select count(*) from public.staff_notifications where incident_id = '${id}' and kind = 'submitted' and status = 'sent';`))
    .toBe("1");

  // The admin's Incidents link shows how many updates are waiting.
  const admin = await signedIn(browser, SEED.emails.admin, /\/admin\/dashboard/);
  await expect(admin.getByRole("link", { name: /^Incidents \(\d+\)$/ }).first()).toBeVisible();
});

test("an admin requesting changes emails the teacher, and their Incidents link shows a dot", async ({ browser }) => {
  const title = "Staff alert check two";
  const id = incident(title, "submitted");
  const subject = `Changes requested: ${learnerName}`;

  const admin = await signedIn(browser, SEED.emails.admin, /\/admin\/dashboard/);
  await admin.goto(`/admin/incidents/${id}`);
  await admin.waitForLoadState("networkidle");
  await admin.locator('textarea[name="reviewNote"]').fill("Please add where it happened.");
  await admin.getByRole("button", { name: /request changes/i }).click();
  await expect(admin.getByText("Changes requested", { exact: true })).toBeVisible();

  await waitForMail(SEED.emails.teacher, subject, 1);
  const text = await body((await mailTo(SEED.emails.teacher, subject))[0]);
  expect(text).toContain("Sign in to see the note.");
  expect(text).toContain(`/teacher/incidents/${id}`);
  expect(text).toContain("/teacher/settings");
  expect(text).not.toContain(title);
  expect(text).not.toContain("Please add where it happened.");

  const teacher = await signedIn(browser, SEED.emails.teacher, /\/teacher\/dashboard/);
  await teacher.setViewportSize({ width: 1280, height: 800 });
  await expect(teacher.getByRole("link", { name: /^Incidents \(\d+\)$/ })).toBeVisible();
});

test("a teacher who turns alerts off gets no review emails", async ({ browser }) => {
  const teacher = await signedIn(browser, SEED.emails.teacher, /\/teacher\/dashboard/);
  await teacher.getByRole("link", { name: "Settings" }).click();
  await expect(teacher).toHaveURL(/\/teacher\/settings$/);
  await teacher.waitForLoadState("networkidle");
  const box = teacher.getByRole("checkbox", { name: /email me about reviews and messages from parents/i });
  await expect(box).toBeChecked();
  await box.uncheck();
  await teacher.getByRole("button", { name: "Save", exact: true }).click();
  await expect(teacher.getByTestId("my-email-alerts").getByRole("status")).toContainText("We will not email you");
  expect(sql(`select email_alerts from public.profiles where id = '${SEED.users.teacher}';`)).toBe("f");

  // Approving emails the parent too; their email shows the after() jobs have run.
  const id = incident("Staff alert check three", "submitted", CHILD.id);
  const admin = await signedIn(browser, SEED.emails.admin, /\/admin\/dashboard/);
  await admin.goto(`/admin/incidents/${id}`);
  await admin.waitForLoadState("networkidle");
  await admin.locator('textarea[name="parentSummary"]').fill("A short note for the family.");
  await admin.getByRole("button", { name: /approve and share/i }).click();
  await expect(admin.getByText("Shared with parents", { exact: true })).toBeVisible();

  await waitForMail(SEED.emails.parent, `New update about ${childName}`, 1);
  await admin.waitForTimeout(3_000);
  expect(await mailTo(SEED.emails.teacher, `Shared with parents: ${childName}`)).toHaveLength(0);
  expect(sql(`select count(*) from public.staff_notifications where incident_id = '${id}';`)).toBe("0");
});
