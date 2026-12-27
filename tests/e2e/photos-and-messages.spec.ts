import { test, expect, type Browser, type Page } from "@playwright/test";
import { SEED } from "./seed-ids";
import { login, resetDb, sql } from "./helpers";

const CHILD = SEED.students[0]; // taught by `teacher`, guarded by `parent`
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

test.beforeAll(() => {
  resetDb();
  // teacher2 heads Grade 5, which includes the teacher's class; make them a plain teacher of another class.
  sql(`delete from public.grade_heads where profile_id = '${SEED.users.teacher2}';`);
});

async function signedIn(browser: Browser, email: string, home: RegExp): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await login(page, email);
  await expect(page).toHaveURL(home);
  return page;
}

test("a school switches direct contact on; photos and messages reach only the right family", async ({ browser }) => {
  // Off by default.
  const teacher = await signedIn(browser, SEED.emails.teacher, /\/teacher\/dashboard/);
  await teacher.goto(`/teacher/classes/${CHILD.classId}`);
  await expect(teacher.getByRole("link", { name: "Take register" })).toBeVisible();
  await expect(teacher.getByRole("button", { name: "Send photos" })).toHaveCount(0);

  const admin = await signedIn(browser, SEED.emails.admin, /\/admin\/dashboard/);
  await admin.goto("/admin/settings");
  const form = admin.getByTestId("school-direct-contact");
  await form.getByRole("checkbox").check();
  await form.getByRole("button", { name: "Save" }).click();
  await expect(form.getByRole("status")).toContainText("can now contact each other directly");

  // The teacher sends a photo from the class page.
  await teacher.reload();
  await teacher.waitForLoadState("networkidle");
  await teacher.getByTestId("photo-input").setInputFiles({ name: "sports-day.png", mimeType: "image/png", buffer: PNG });
  const dialog = teacher.getByRole("dialog", { name: "Who is in the photo?" });
  const name = sql(`select first_name || ' ' || last_name from public.students where id = '${CHILD.id}';`);
  await dialog.getByRole("checkbox", { name }).check();
  await dialog.getByRole("button", { name: "Send to the parents of 1 learner" }).click();
  await expect(dialog).toHaveCount(0);
  const photoId = sql(`select id from public.attachments where student_id = '${CHILD.id}' and mime_type = 'image/jpeg';`);
  expect(photoId).toMatch(/^[0-9a-f-]{36}$/);

  // The child's parent sees it and writes to the teacher.
  const parent = await signedIn(browser, SEED.emails.parent, /\/parent\/dashboard/);
  await parent.goto(`/parent/children/${CHILD.id}`);
  await expect(parent.getByTestId("learner-photos").getByRole("link")).toHaveAttribute("href", `/attachments/${photoId}`);
  expect((await parent.request.get(`/attachments/${photoId}`)).status()).toBe(200);
  await parent.getByRole("link", { name: "Message teachers", exact: true }).click();
  await parent.waitForURL(`**/parent/messages/${CHILD.id}`);
  await parent.waitForLoadState("networkidle");
  await parent.getByLabel("Message", { exact: true }).fill("Thank you for the lovely photo!");
  await parent.getByRole("button", { name: "Send" }).click();
  await expect(parent.getByTestId("conversation").getByText("Thank you for the lovely photo!")).toBeVisible();
  await expect(parent.getByLabel("Message", { exact: true })).toHaveValue("");

  // The teacher reads it and replies.
  await teacher.goto("/teacher/messages");
  await expect(teacher.getByTestId("thread-list").getByText("1 new")).toBeVisible();
  await teacher.getByTestId("thread-list").getByRole("link").click();
  await expect(teacher.getByTestId("conversation")).toContainText("Thank you for the lovely photo!");
  await expect.poll(() => sql(`select count(*) from public.messages where read_at is null;`)).toBe("0");
  await teacher.waitForLoadState("networkidle");
  await teacher.getByLabel("Message", { exact: true }).fill("A pleasure.");
  await teacher.getByRole("button", { name: "Send" }).click();
  await expect(teacher.getByTestId("conversation")).toContainText("A pleasure.");
  await parent.reload();
  await expect(parent.getByTestId("conversation")).toContainText("A pleasure.");

  // Another parent and another class's teacher reach neither.
  const otherParent = await signedIn(browser, SEED.emails.parent2, /\/parent\/dashboard/);
  expect((await otherParent.request.get(`/attachments/${photoId}`, { maxRedirects: 0 })).status()).toBe(403);
  await otherParent.goto(`/parent/messages/${CHILD.id}`);
  await expect(otherParent.getByTestId("conversation")).toHaveCount(0);
  const otherTeacher = await signedIn(browser, SEED.emails.teacher2, /\/teacher\/dashboard/);
  expect((await otherTeacher.request.get(`/attachments/${photoId}`, { maxRedirects: 0 })).status()).toBe(403);
  await otherTeacher.goto(`/teacher/messages/${CHILD.id}/${SEED.users.parent}`);
  await expect(otherTeacher.getByTestId("conversation")).toHaveCount(0);

  // The admin sees both and can remove the photo.
  await admin.goto(`/admin/students/${CHILD.id}`);
  await admin.waitForLoadState("networkidle");
  await expect(admin.getByRole("heading", { name: "Messages with teachers" })).toBeVisible();
  await admin.getByRole("button", { name: /^Remove photo from/ }).click();
  await admin.getByRole("dialog").getByRole("button", { name: "Remove" }).click();
  await expect(admin.getByTestId("learner-photos")).toHaveCount(0);
  expect((await parent.request.get(`/attachments/${photoId}`, { maxRedirects: 0 })).status()).toBe(403);
});
