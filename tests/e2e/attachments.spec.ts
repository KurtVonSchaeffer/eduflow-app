import { test, expect, type Browser, type Page } from "@playwright/test";
import { SEED } from "./seed-ids";
import { login, resetDb, sql } from "./helpers";

const INCIDENT = SEED.incidents.draft; // students[0], reported by `teacher`, guarded by `parent`
const CHILD = SEED.students[0];
const TITLE = "Draft: missing homework";

// A 1×1 transparent PNG and the smallest useful PDF.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);
const PDF = Buffer.from(
  "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\n" +
    "trailer<</Root 1 0 R>>\n%%EOF\n",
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

test("teacher attaches files, admin shares one, only that one reaches the parent", async ({ browser }) => {
  // Teacher adds a photo and a PDF to their draft, then submits it.
  const teacher = await signedIn(browser, SEED.emails.teacher, /\/teacher\/dashboard/);
  await teacher.goto(`/teacher/incidents/${INCIDENT}`);
  await teacher.waitForLoadState("networkidle");
  const manager = teacher.getByTestId("attachment-manager");
  await manager.getByTestId("attachment-input").setInputFiles([
    { name: "photo.png", mimeType: "image/png", buffer: PNG },
    { name: "notes.pdf", mimeType: "application/pdf", buffer: PDF },
  ]);
  await expect(manager.getByTestId("attachment-item")).toHaveCount(2);
  await expect(manager.getByText("photo.png")).toBeVisible();
  await expect(manager.getByText("notes.pdf")).toBeVisible();

  // A file that only claims to be a photo is refused.
  await manager.getByTestId("attachment-input").setInputFiles({ name: "fake.png", mimeType: "image/png", buffer: Buffer.from("<svg></svg>") });
  await expect(manager.getByRole("alert")).toContainText("Only photos (JPEG, PNG or WebP) and PDFs can be added.");
  await expect(manager.getByTestId("attachment-item")).toHaveCount(2);

  await teacher.getByRole("button", { name: /submit for review/i }).click();
  await expect(teacher.getByRole("button", { name: /submit for review/i })).toHaveCount(0);

  const photoId = sql(`select id from public.attachments where incident_id = '${INCIDENT}' and file_name = 'photo.png';`);
  const pdfId = sql(`select id from public.attachments where incident_id = '${INCIDENT}' and file_name = 'notes.pdf';`);
  expect(photoId).toMatch(/^[0-9a-f-]{36}$/);
  expect(pdfId).toMatch(/^[0-9a-f-]{36}$/);

  // Admin approves and shares only the photo.
  const admin = await signedIn(browser, SEED.emails.admin, /\/admin\/dashboard/);
  await admin.goto(`/admin/incidents/${INCIDENT}`);
  await admin.waitForLoadState("networkidle");
  // The admin can read both files (RLS), and the page lists them before approval.
  expect(sql(`begin; set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"${SEED.users.admin}","role":"authenticated","aal":"aal2"}', true);
select count(*) from public.attachments where incident_id = '${INCIDENT}'; commit;`).split("\n").pop()).toBe("2");
  await expect(admin.getByRole("heading", { name: "Photos and files" })).toBeVisible();
  await expect(admin.getByRole("checkbox", { name: /share with parents: photo\.png/i })).toBeVisible();
  await admin.locator('textarea[name="parentSummary"]').fill("Homework has been missed three times this month. Please check the homework diary.");
  await admin.getByRole("button", { name: /approve and share/i }).click();
  await expect(admin.getByText("Shared with parents", { exact: true })).toBeVisible();
  const share = admin.getByRole("checkbox", { name: /share with parents: photo\.png/i });
  await share.check();
  await expect(share).toBeChecked();
  await expect.poll(() => sql(`select shared_with_parents from public.attachments where id = '${photoId}';`)).toBe("t");
  await admin.reload();
  await expect(admin.getByRole("checkbox", { name: /share with parents: photo\.png/i })).toBeChecked();
  await expect(admin.getByRole("checkbox", { name: /share with parents: notes\.pdf/i })).not.toBeChecked();

  // Parent sees only the photo and can open it.
  const parent = await signedIn(browser, SEED.emails.parent, /\/parent\/dashboard/);
  await parent.goto(`/parent/children/${CHILD.id}`);
  const update = parent.getByRole("listitem").filter({ hasText: TITLE }).first();
  await expect(update.getByTestId("attachment-item")).toHaveCount(1);
  await expect(update.getByRole("link", { name: "Open photo photo.png" })).toHaveAttribute("href", `/attachments/${photoId}`);
  await expect(update.getByText("notes.pdf")).toHaveCount(0);

  const opened = await parent.request.get(`/attachments/${photoId}`);
  expect(opened.status()).toBe(200);
  expect(opened.headers()["content-type"]).toContain("image/png");
  expect((await opened.body()).subarray(0, 4)).toEqual(PNG.subarray(0, 4));
  expect((await parent.request.get(`/attachments/${pdfId}`, { maxRedirects: 0 })).status()).toBe(403);

  // A teacher of another class cannot fetch the file.
  const other = await signedIn(browser, SEED.emails.teacher2, /\/teacher\/dashboard/);
  expect((await other.request.get(`/attachments/${photoId}`, { maxRedirects: 0 })).status()).toBe(403);

  // Signed out: no access at all.
  const anonymous = await (await browser.newContext()).newPage();
  expect((await anonymous.request.get(`/attachments/${photoId}`, { maxRedirects: 0 })).status()).toBe(401);
});
