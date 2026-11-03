import { test, expect, type Browser, type Page } from "@playwright/test";
import { SEED } from "./seed-ids";
import { login, resetDb, sql } from "./helpers";

const CHILD = SEED.students[0]; // guarded by `parent` (the seed already has one approved update for this learner)

test.beforeAll(() => {
  resetDb();
});

async function signedIn(browser: Browser, email: string, home: RegExp): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await login(page, email);
  await expect(page).toHaveURL(home);
  return page;
}

/** A submitted incident for the seed parent's child, inserted as postgres (fixture). */
function submittedIncident(title: string): string {
  return sql(`insert into public.incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, status)
    values ('${SEED.school}', '${CHILD.id}', '${SEED.users.teacher}', 'positive', 'low', '${title}',
            'Staff-only description for ${title}.', now() - interval '1 hour', 'submitted') returning id;`);
}

test("parent sees a new update, opening it records the read, and the admin sees who read it", async ({ browser }) => {
  const parent = await signedIn(browser, SEED.emails.parent, /\/parent\/dashboard/);
  // Opening the child's page reads the seed update, so only the update approved below is new.
  await parent.goto(`/parent/children/${CHILD.id}`);
  await expect(parent.getByRole("heading", { name: "Updates from school" })).toBeVisible();
  await parent.goto("/parent/dashboard");
  await expect(parent.getByTestId("child-new-updates")).toHaveCount(0);

  const title = "Read receipt check";
  const id = submittedIncident(title);
  const admin = await signedIn(browser, SEED.emails.admin, /\/admin\/dashboard/);
  await admin.goto(`/admin/incidents/${id}`);
  await admin.waitForLoadState("networkidle");
  await admin.locator('textarea[name="parentSummary"]').fill("Helped a classmate find their reading book.");
  await admin.getByRole("button", { name: /approve and share/i }).click();
  await expect(admin.getByText("Shared with parents", { exact: true })).toBeVisible();
  await admin.reload();
  await expect(admin.getByTestId("incident-read-by")).toHaveText(/^Read by 0 of \d+ parents?$/);

  await parent.reload();
  await expect(parent.getByTestId("child-new-updates")).toHaveText("1 new update");

  await parent.getByRole("link", { name: /view updates/i }).first().click();
  await expect(parent).toHaveURL(new RegExp(`/parent/children/${CHILD.id}$`));
  const fresh = parent.getByRole("listitem").filter({ hasText: title });
  await expect(fresh.getByTestId("update-new")).toHaveText("New");
  await expect(parent.getByTestId("update-new")).toHaveCount(1); // the seed update was already read

  await admin.reload();
  await expect(admin.getByTestId("incident-read-by")).toHaveText(/^Read by 1 of \d+ parents?$/);
  await expect(admin.getByRole("listitem").filter({ hasText: /Read \d/ })).toHaveCount(1);

  // Next visit: nothing is new any more.
  await parent.reload();
  await expect(parent.getByTestId("update-new")).toHaveCount(0);
  await parent.goto("/parent/dashboard");
  await expect(parent.getByTestId("child-new-updates")).toHaveCount(0);
});

test("announcement seen count goes up after a parent views announcements", async ({ browser }) => {
  const title = "Read receipt sports day";
  sql(`insert into public.announcements (school_id, title, body, audience)
    values ('${SEED.school}', '${title}', 'Sports day is on Friday. Bring a hat and water.', 'school');`);

  const admin = await signedIn(browser, SEED.emails.admin, /\/admin\/dashboard/);
  await admin.goto("/admin/announcements");
  const card = admin.getByTestId("announcement").filter({ hasText: title });
  await expect(card.getByTestId("announcement-seen")).toHaveText("Not seen by parents yet");

  const parent = await signedIn(browser, SEED.emails.parent, /\/parent\/dashboard/);
  await parent.goto("/parent/announcements");
  await expect(parent.getByRole("heading", { name: title })).toBeVisible();

  await admin.reload();
  await expect(card.getByTestId("announcement-seen")).toHaveText("Seen by 1 parent");

  // A second visit by the same parent does not count twice.
  await parent.reload();
  await expect(parent.getByRole("heading", { name: title })).toBeVisible();
  await admin.reload();
  await expect(card.getByTestId("announcement-seen")).toHaveText("Seen by 1 parent");
});
