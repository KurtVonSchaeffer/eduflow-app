import { test, expect, type Browser, type Page } from "@playwright/test";
import { SEED } from "./seed-ids";
import { MAILPIT, login, resetDb, sql } from "./helpers";

type MailpitSummary = { ID: string; Subject: string; To: { Address: string }[] };

const TITLE = "Grade 5 swimming gala";
const BODY_LINES = ["The gala is on Friday at 09:00.", "Bring a towel & <b>sunscreen</b>."];
const SUBJECT = `New announcement: ${TITLE}`;

test.beforeAll(async () => {
  resetDb();
  await fetch(`${MAILPIT}/messages`, { method: "DELETE" }); // start with an empty inbox
  // parent guards a Grade 5 learner (class1); move parent2's learner to Grade 6A (class3).
  sql(`update public.students set class_id = '${SEED.classes[2]}' where id = '${SEED.guardianships.parent2}';`);
});

async function signedIn(browser: Browser, email: string, home: RegExp): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await login(page, email);
  await expect(page).toHaveURL(home);
  return page;
}

async function emailsTo(to: string): Promise<MailpitSummary[]> {
  const list = await fetch(`${MAILPIT}/messages?limit=200`).then((r) => r.json());
  return (list.messages ?? []).filter(
    (m: MailpitSummary) => m.Subject === SUBJECT && m.To.some((t) => t.Address.toLowerCase() === to.toLowerCase()),
  );
}

test("admin posts a Grade 5 announcement: Grade 5 parent and teacher see it, another grade's parent does not", async ({ browser }) => {
  const admin = await signedIn(browser, SEED.emails.admin, /\/admin\/dashboard/);
  await admin.getByRole("link", { name: "Announcements" }).filter({ visible: true }).first().click();
  await expect(admin).toHaveURL(/\/admin\/announcements$/);
  await admin.waitForLoadState("networkidle");

  const form = admin.getByTestId("announcement-form");
  await form.getByLabel("Title", { exact: true }).fill(TITLE);
  await form.getByLabel("Announcement", { exact: true }).fill(BODY_LINES.join("\n"));
  await form.getByLabel("Who should see this").selectOption("grade");
  await form.getByLabel("Grade", { exact: true }).selectOption("5");
  await form.getByRole("checkbox", { name: "Also email parents" }).check();
  await form.getByRole("button", { name: "Post announcement" }).click();
  await expect(admin.getByText("Announcement posted. Parents are being emailed.", { exact: true })).toBeVisible();
  await expect(admin.getByTestId("announcement").filter({ hasText: TITLE })).toContainText("Grade 5");
  expect(sql(`select audience || ':' || grade from public.announcements where title = '${TITLE}';`)).toBe("grade:5");

  // Parent of a Grade 5 learner: on the dashboard and the full list, line breaks kept, text not run as HTML.
  const parent = await signedIn(browser, SEED.emails.parent, /\/parent\/dashboard/);
  await expect(parent.getByTestId("announcement").filter({ hasText: TITLE })).toBeVisible();
  await parent.getByRole("link", { name: "News" }).filter({ visible: true }).first().click();
  await expect(parent).toHaveURL(/\/parent\/announcements$/);
  const card = parent.getByTestId("announcement").filter({ hasText: TITLE });
  await expect(card).toContainText("Bring a towel & <b>sunscreen</b>.");
  expect(await card.locator("b").count()).toBe(0);
  expect(await card.locator("p").innerText()).toBe(BODY_LINES.join("\n"));

  // Parent whose learner is in Grade 6: not shown.
  const parent2 = await signedIn(browser, SEED.emails.parent2, /\/parent\/dashboard/);
  await parent2.goto("/parent/announcements");
  await expect(parent2.getByRole("heading", { name: "Term 4 starts on Tuesday" })).toBeVisible(); // school-wide still shows
  await expect(parent2.getByText(TITLE)).toHaveCount(0);

  // Teacher of a Grade 5 class sees it.
  const teacher = await signedIn(browser, SEED.emails.teacher, /\/teacher\/dashboard/);
  await teacher.goto("/teacher/announcements");
  await expect(teacher.getByRole("heading", { name: TITLE })).toBeVisible();

  // Email: Grade 5 parent only, with the title and a sign-in link but not the body.
  await expect.poll(async () => (await emailsTo(SEED.emails.parent)).length, { timeout: 20_000 }).toBe(1);
  const [msg] = await emailsTo(SEED.emails.parent);
  const full = await fetch(`${MAILPIT}/message/${msg.ID}`).then((r) => r.json());
  const body = `${full.Text ?? ""}\n${full.HTML ?? ""}`;
  expect(body).toContain("/parent/announcements");
  expect(body).toContain("Sign in to read it");
  expect(body).not.toContain("The gala is on Friday");
  expect(await emailsTo(SEED.emails.parent2)).toHaveLength(0);

  // The admin sees how the emails went, and can send any that failed.
  const emails = () => admin.getByTestId("announcement").filter({ hasText: TITLE }).getByTestId("announcement-emails");
  await expect.poll(() => sql(`select count(*) from public.announcement_emails where status = 'sent';`)).toBe("1");
  await admin.reload();
  await expect(emails()).toHaveText("Emailed 1 parent");
  sql(`update public.announcement_emails set status = 'failed';`);
  await admin.reload();
  await expect(emails()).toHaveText("Emailed 0 of 1 parent");
  await admin.waitForLoadState("networkidle");
  await admin.getByRole("button", { name: `Email the other 1 about "${TITLE}"` }).click();
  await expect(admin.getByText("Parents are being emailed.", { exact: true })).toBeVisible();
  await expect.poll(async () => (await emailsTo(SEED.emails.parent)).length, { timeout: 20_000 }).toBe(2);
});

test("admin pins, edits and deletes an announcement", async ({ browser }) => {
  const admin = await signedIn(browser, SEED.emails.admin, /\/admin\/dashboard/);
  await admin.goto("/admin/announcements");
  await admin.waitForLoadState("networkidle");
  await admin.getByRole("link", { name: `Edit "${TITLE}"` }).click();
  await expect(admin).toHaveURL(/\/admin\/announcements\/[0-9a-f-]+$/);
  await admin.waitForLoadState("networkidle");
  await admin.getByLabel("Title", { exact: true }).fill(`${TITLE} (moved)`);
  await admin.getByRole("checkbox", { name: "Pin to the top" }).check();
  await admin.getByRole("button", { name: "Save changes" }).click();
  await expect(admin).toHaveURL(/\/admin\/announcements$/);
  const card = admin.getByTestId("announcement").filter({ hasText: `${TITLE} (moved)` });
  await expect(card).toContainText("Pinned");

  await card.getByRole("button", { name: /delete/i }).click();
  await admin.getByRole("dialog").getByRole("button", { name: "Yes, delete" }).click();
  await expect(admin.getByText("Announcement deleted.", { exact: true })).toBeVisible();
  await expect(admin.getByText(`${TITLE} (moved)`)).toHaveCount(0);
  expect(sql(`select count(*) from public.announcements where title like '${TITLE}%';`)).toBe("0");
  expect(sql(`select count(*) from public.audit_log where action = 'announcement.deleted';`)).toBe("1");

  const parent = await signedIn(browser, SEED.emails.parent, /\/parent\/dashboard/);
  await parent.goto("/parent/announcements");
  await expect(parent.getByRole("heading", { name: "Grade 5 museum outing" })).toBeVisible();
  await expect(parent.getByText(TITLE)).toHaveCount(0);
});
