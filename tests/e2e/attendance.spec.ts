import { test, expect, type Browser, type Page } from "@playwright/test";
import { SEED } from "./seed-ids";
import { MAILPIT, login, resetDb, sql, studentFirstName } from "./helpers";

type MailpitSummary = { ID: string; Subject: string; To: { Address: string }[] };

const CLASS = SEED.classes[0]; // taught by `teacher`
const CHILD = SEED.students[0]; // Amara Adeyemi, guarded by `parent`
let firstName: string;
let today: string;

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  resetDb();
  await fetch(`${MAILPIT}/messages`, { method: "DELETE" });
  firstName = studentFirstName(CHILD.admissionNumber);
  today = sql(`select (now() at time zone 'Africa/Johannesburg')::date;`);
});

async function signedIn(browser: Browser, email: string, home: RegExp): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await login(page, email);
  await expect(page).toHaveURL(home);
  return page;
}

async function absenceEmailsTo(to: string): Promise<MailpitSummary[]> {
  const list = await fetch(`${MAILPIT}/messages?limit=200`).then((r) => r.json());
  return (list.messages ?? []).filter(
    (m: MailpitSummary) => m.Subject === `${firstName} was marked absent today` && m.To.some((t) => t.Address.toLowerCase() === to.toLowerCase()),
  );
}

test("admin switches on absence emails", async ({ browser }) => {
  const admin = await signedIn(browser, SEED.emails.admin, /\/admin\/dashboard/);
  await admin.goto("/admin/settings");
  await admin.waitForLoadState("networkidle");
  const form = admin.getByTestId("school-absence-alerts");
  const box = form.getByRole("checkbox", { name: /email parents when a learner is marked absent/i });
  await expect(box).not.toBeChecked();
  await box.check();
  await form.getByRole("button", { name: "Save", exact: true }).click();
  await expect(form.getByRole("status")).toContainText("Parents will be emailed");
  expect(sql(`select parent_absence_alerts from public.schools where id = '${SEED.school}';`)).toBe("t");
});

test("teacher takes today's register with one learner absent", async ({ browser }) => {
  const teacher = await signedIn(browser, SEED.emails.teacher, /\/teacher\/dashboard/);
  await expect(teacher.getByTestId("registers-due")).toContainText("Grade 5A");
  await teacher.goto(`/teacher/classes/${CLASS}`);
  await teacher.getByRole("link", { name: "Take register" }).click();
  await expect(teacher).toHaveURL(new RegExp(`/teacher/classes/${CLASS}/register`));
  await teacher.waitForLoadState("networkidle");

  const row = teacher.getByRole("button", { name: new RegExp(`, ${firstName}: Present`) });
  await row.click();
  await expect(teacher.getByRole("button", { name: new RegExp(`, ${firstName}: Absent`) })).toBeVisible();
  await expect(teacher.getByTestId("count-absent")).toHaveText("Absent: 1");
  await teacher.getByRole("button", { name: `Add note for ${firstName} Adeyemi` }).click();
  await teacher.getByLabel(`Note for ${firstName} (optional)`).fill("No message from home yet");
  await teacher.getByRole("button", { name: "Save register" }).click();
  await expect(teacher.getByRole("status")).toContainText("Register saved at");
  await expect(teacher.getByTestId("register-saved")).toContainText("Saved at");

  expect(sql(`select status from public.attendance where student_id = '${CHILD.id}' and date = '${today}';`)).toBe("absent");
  expect(sql(`select count(*) from public.attendance where class_id = '${CLASS}' and date = '${today}';`)).toBe("7");

  // Re-opened, the register shows the saved values.
  await teacher.reload();
  await expect(teacher.getByRole("button", { name: new RegExp(`, ${firstName}: Absent`) })).toBeVisible();
  await teacher.goto("/teacher/dashboard");
  await expect(teacher.getByTestId("registers-due")).toHaveCount(0);
});

test("the parent is emailed once, with only the first name", async () => {
  await expect.poll(async () => (await absenceEmailsTo(SEED.emails.parent)).length, { timeout: 20_000 }).toBe(1);
  const [msg] = await absenceEmailsTo(SEED.emails.parent);
  const full = await fetch(`${MAILPIT}/message/${msg.ID}`).then((r) => r.json());
  const body = `${full.Text ?? ""}\n${full.HTML ?? ""}`;
  expect(body).toContain(`${firstName} was marked absent today. Sign in for details.`);
  expect(body).toContain(`/parent/children/${CHILD.id}`);
  expect(body).not.toContain("No message from home yet");
});

test("admin attendance page shows the register taken with one absent", async ({ browser }) => {
  const admin = await signedIn(browser, SEED.emails.admin, /\/admin\/dashboard/);
  await admin.getByRole("link", { name: "Attendance" }).filter({ visible: true }).first().click();
  await expect(admin).toHaveURL(/\/admin\/attendance$/);
  const card = admin.getByTestId(`attendance-class-${CLASS}`);
  await expect(card).toContainText("Taken");
  await expect(admin.getByTestId(`attendance-counts-${CLASS}`)).toContainText("Absent 1");
  await expect(admin.getByTestId(`attendance-class-${SEED.classes[1]}`)).toContainText("Not taken");
  await expect(admin.getByTestId("total-absent")).toHaveText("1");

  // The learner page lists the day with the note (staff only).
  await admin.goto(`/admin/students/${CHILD.id}`);
  await expect(admin.getByTestId("learner-attendance")).toContainText("Absent");
  await expect(admin.getByTestId("learner-attendance")).toContainText("No message from home yet");
});

test("parent sees the absence on the child page", async ({ browser }) => {
  const parent = await signedIn(browser, SEED.emails.parent, /\/parent\/dashboard/);
  await parent.goto(`/parent/children/${CHILD.id}`);
  const section = parent.getByTestId("parent-attendance");
  await expect(section).toContainText("Attendance this year");
  await expect(section).toContainText("Absent");
  await expect(section).not.toContainText("No message from home yet");
});

test("teacher cannot change yesterday's register", async ({ browser }) => {
  const yesterday = sql(`select (now() at time zone 'Africa/Johannesburg')::date - 1;`);
  const teacher = await signedIn(browser, SEED.emails.teacher, /\/teacher\/dashboard/);
  await teacher.goto(`/teacher/classes/${CLASS}/register?date=${yesterday}`);
  await expect(teacher.getByTestId("register-read-only")).toContainText("You can only change today's register");
  await expect(teacher.getByRole("button", { name: "Save register" })).toHaveCount(0);
  await expect(teacher.getByRole("button", { name: /Tap to change/ })).toHaveCount(0);
});

test("admin export contains the absence and is audited", async ({ browser }) => {
  const admin = await signedIn(browser, SEED.emails.admin, /\/admin\/dashboard/);
  const res = await admin.request.get(`/admin/attendance/export?from=${today}&to=${today}&classId=${CLASS}`);
  expect(res.status()).toBe(200);
  expect(res.headers()["content-disposition"]).toContain(`eduflow-attendance-${today}.csv`);
  const csv = await res.text();
  expect(csv.startsWith("﻿")).toBe(true);
  expect(csv).toContain("\r\n");
  expect(csv).toMatch(new RegExp(`${today},${firstName} Adeyemi,${CHILD.admissionNumber},Grade 5A,Grade 5,Absent,No message from home yet`));
  expect(sql(`select count(*) from public.audit_log where action = 'attendance.exported';`)).toBe("1");

  const teacher = await signedIn(browser, SEED.emails.teacher, /\/teacher\/dashboard/);
  const denied = await teacher.request.get(`/admin/attendance/export?from=${today}&to=${today}`, { maxRedirects: 0 });
  expect(denied.status()).not.toBe(200);
});
