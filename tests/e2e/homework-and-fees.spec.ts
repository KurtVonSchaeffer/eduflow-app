import { test, expect, type Browser, type Page } from "@playwright/test";
import { SEED } from "./seed-ids";
import { MAILPIT, login, resetDb, sql } from "./helpers";

const CHILD = SEED.students[0]; // taught by `teacher`, guarded by `parent`

test.beforeAll(async () => {
  resetDb();
  await fetch(`${MAILPIT}/messages`, { method: "DELETE" }); // start with an empty inbox
});

/** Waits for exactly one email to the parent whose subject starts with `subject`, and returns its text. */
async function emailToParent(subject: string): Promise<string> {
  const find = async (): Promise<{ ID: string }[]> => {
    const { messages } = await fetch(`${MAILPIT}/messages?limit=200`).then((r) => r.json());
    return (messages ?? []).filter((m: { Subject: string; To: { Address: string }[] }) => m.Subject.startsWith(subject) && m.To.some((t) => t.Address === SEED.emails.parent));
  };
  await expect.poll(async () => (await find()).length, { timeout: 20_000 }).toBe(1);
  const mail = await fetch(`${MAILPIT}/message/${(await find())[0].ID}`).then((r) => r.json());
  return `${mail.Subject}\n${mail.Text}\n${mail.HTML}`;
}

async function signedIn(browser: Browser, email: string, home: RegExp): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await login(page, email);
  await expect(page).toHaveURL(home);
  return page;
}

test("a teacher sets homework; the parent sees it and asks about it", async ({ browser }) => {
  sql(`update public.schools set direct_parent_contact = true where id = (select school_id from public.students where id = '${CHILD.id}');`);
  const teacher = await signedIn(browser, SEED.emails.teacher, /\/teacher\/dashboard/);
  await teacher.goto(`/teacher/classes/${CHILD.classId}`);
  await teacher.getByRole("link", { name: "Homework" }).click();
  await teacher.waitForURL("**/homework");
  await teacher.waitForLoadState("networkidle");
  const form = teacher.getByTestId("homework-form");
  await form.getByRole("button", { name: "Set homework" }).click();
  await expect(form.getByText("Enter what the homework is.")).toBeVisible();
  await form.getByLabel("Homework", { exact: true }).fill("Maths, page 12");
  await form.getByLabel("Due").fill("2099-01-20");
  await form.getByRole("button", { name: "Set homework" }).click();
  await expect(teacher.getByTestId("homework-list")).toContainText("Maths, page 12");
  expect(await emailToParent("New homework for ")).not.toContain("Maths"); // the details stay in EduFlow

  const parent = await signedIn(browser, SEED.emails.parent, /\/parent\/dashboard/);
  await parent.goto(`/parent/children/${CHILD.id}`);
  await expect(parent.getByTestId("homework-list")).toContainText("Due Tue, 20 Jan 2099");
  await parent.getByRole("link", { name: 'Message teachers about "Maths, page 12"' }).click();
  await parent.waitForURL(`**/parent/messages/${CHILD.id}?about=**`);
  await expect(parent.getByLabel("Message", { exact: true })).toHaveValue('About the homework "Maths, page 12": ');

  const otherParent = await signedIn(browser, SEED.emails.parent2, /\/parent\/dashboard/);
  await otherParent.goto(`/parent/children/${CHILD.id}`);
  await expect(otherParent.getByTestId("homework-list")).toHaveCount(0);

  await teacher.getByRole("button", { name: 'Remove "Maths, page 12"' }).click();
  await teacher.getByRole("dialog").getByRole("button", { name: "Remove" }).click();
  await expect(teacher.getByText("No homework due.")).toBeVisible();
});

test("an admin charges fees and records a payment; the parent sees the balance", async ({ browser }) => {
  const admin = await signedIn(browser, SEED.emails.admin, /\/admin\/dashboard/);
  await admin.goto("/admin/fees");
  await admin.waitForLoadState("networkidle");
  const details = admin.getByTestId("payment-details-form");
  await details.getByLabel("Payment details").fill("Test Bank, account 000");
  await details.getByRole("button", { name: "Save" }).click();
  await expect(admin.getByText("Payment details saved.").first()).toBeVisible();

  const charge = admin.getByTestId("charge-fees-form");
  await charge.getByLabel("What is it for?").fill("Term 1 fees");
  await charge.getByLabel("Amount for each learner (R)").fill("1 500");
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  await charge.getByLabel("Date", { exact: true }).fill(yesterday);
  await charge.getByLabel("Due date").fill(yesterday);
  await charge.getByLabel("Who to charge").selectOption("class");
  await charge.getByLabel("Class", { exact: true }).selectOption(CHILD.classId);
  await charge.getByRole("button", { name: "Charge fee" }).click();
  await expect(admin.getByTestId("fee-batches")).toContainText("Term 1 fees");
  expect(await emailToParent("New school fee for ")).not.toMatch(/Term 1|1\s?500/);

  await admin.goto(`/admin/students/${CHILD.id}`);
  await admin.waitForLoadState("networkidle");
  const entry = admin.getByTestId("fee-entry-form");
  await entry.getByLabel("Amount (R)").fill("700.50");
  await entry.getByRole("button", { name: "Add to account" }).click();
  await expect(admin.getByTestId("fee-balance")).toHaveText(/R\s799\.50 owing/);

  const parent = await signedIn(browser, SEED.emails.parent, /\/parent\/dashboard/);
  await expect(parent.getByTestId("fees-due")).toContainText(/R\s799\.50 is overdue/);
  await parent.goto(`/parent/children/${CHILD.id}`);
  await expect(parent.getByTestId("fee-balance")).toHaveText(/R\s799\.50 owing/);
  await expect(parent.getByText("Test Bank, account 000")).toBeVisible();
  await expect(parent.getByTestId("fee-statement").getByRole("button")).toHaveCount(0);

  // A family with an arrangement hears nothing; once it ends, the office can remind them.
  await admin.getByRole("button", { name: "Note an arrangement" }).click();
  await expect(admin.getByTestId("fee-arrangement")).toContainText("they get no fee reminders");
  await parent.goto("/parent/dashboard");
  await expect(parent.getByTestId("fees-due")).toHaveCount(0);
  await admin.getByRole("button", { name: "End arrangement" }).click();
  await expect(admin.getByRole("button", { name: "Note an arrangement" })).toBeVisible();

  await admin.goto("/admin/fees");
  await admin.waitForLoadState("networkidle");
  await admin.getByRole("button", { name: "Remind parents" }).click();
  await admin.getByRole("dialog").getByRole("button", { name: "Send reminder" }).click();
  await expect(admin.getByTestId("fees-owed")).toContainText("Last reminder:");
  expect(await emailToParent("Reminder: school fees for ")).not.toContain("799");
  await admin.getByRole("button", { name: 'Remove "Term 1 fees"' }).click();
  await admin.getByRole("dialog").getByRole("button", { name: "Remove" }).click();
  await expect(admin.getByTestId("fee-batches")).toHaveCount(0);
  await parent.goto(`/parent/children/${CHILD.id}`);
  await expect(parent.getByTestId("fee-balance")).toHaveText(/R\s700\.50 in credit/);
});

test("an admin sets the year's fees and charges everyone once", async ({ browser }) => {
  // Before the reset, which takes long enough for the last test's connection to the inbox to close.
  await fetch(`${MAILPIT}/messages`, { method: "DELETE" });
  resetDb();
  const year = new Date().getFullYear() + 1;
  const admin = await signedIn(browser, SEED.emails.admin, /\/admin\/dashboard/);
  await admin.goto(`/admin/fees/structure?year=${year}`);
  await admin.waitForLoadState("networkidle");
  const dates = admin.getByTestId("fee-dates-form");
  await dates.getByLabel("First due date").fill(`${year}-01-31`);
  await dates.getByRole("button", { name: "Save due dates" }).click();
  await expect(admin.getByTestId("fee-dates")).toContainText(`31 Oct ${year}`);

  const fee = admin.getByTestId("fee-item-form");
  await fee.getByLabel("What is it for?").fill("School fees");
  await fee.getByLabel("Who pays this?").selectOption("school");
  await fee.getByLabel("Amount for the year (R)").fill("18 000");
  await fee.getByRole("button", { name: "Add fee" }).click();
  await expect(admin.getByTestId("fee-items")).toContainText("School fees: Whole school");
  await admin.getByRole("button", { name: "Charge these fees" }).click();
  await admin.getByRole("dialog").getByRole("button", { name: "Charge fees" }).click();
  await expect(admin.getByText(/There is nobody to charge right now/)).toBeVisible();
  await expect(admin.getByTestId("fee-dates-form")).toHaveCount(0);
  expect(await emailToParent("New school fee for ")).not.toMatch(/18\s?000/); // one email for all ten payments

  const parent = await signedIn(browser, SEED.emails.parent, /\/parent\/dashboard/);
  await parent.goto(`/parent/children/${CHILD.id}`);
  await expect(parent.getByTestId("fee-balance")).toHaveText(/R\s18\s000\.00 owing/);
  await expect(parent.getByText("This includes fees that are not due yet.")).toBeVisible();
  await expect(parent.getByTestId("fee-statement")).toContainText("School fees (10 of 10)");
  await parent.goto("/admin/fees/structure");
  await expect(parent).not.toHaveURL(/\/admin\//);
});
