import { test, expect, type Page } from "@playwright/test";
import { SEED } from "./seed-ids";
import { login, resetDb, sql } from "./helpers";

test.beforeAll(() => resetDb());

const learner = SEED.students[0]; // Amara, Grade 5A (teacher); parent guards her
const ALLERGY = "Peanuts, carries an EpiPen";

async function signIn(page: Page, email: string, home: RegExp) {
  await login(page, email);
  await expect(page).toHaveURL(home);
}

test("parent adds an emergency contact and an allergy; teachers, other teachers and admins see what they should", async ({ page, browser }) => {
  // Parent: add an emergency contact and an allergy.
  await signIn(page, SEED.emails.parent, /\/parent\/dashboard/);
  await page.goto(`/parent/children/${learner.id}`);
  const section = page.locator("section", { has: page.getByRole("heading", { name: "Contact and medical details" }) });
  await expect(section.getByText(/staff who work with Amara can see/)).toBeVisible();
  await expect(section.getByText("Ngozi Adeyemi")).toBeVisible(); // seed contact

  await section.getByRole("button", { name: "Add contact" }).click();
  const contactDialog = page.getByRole("dialog", { name: "Add a contact" });
  await contactDialog.locator('input[name="name"]').fill("Sipho Adeyemi");
  await contactDialog.locator('input[name="relationship"]').fill("Uncle");
  await contactDialog.locator('input[name="phone"]').fill("+27 83 555 0142");
  await contactDialog.getByLabel("Emergency contact").check();
  await contactDialog.getByRole("button", { name: "Add contact" }).click();
  await expect(contactDialog).toBeHidden();
  await expect(section.getByText("Sipho Adeyemi")).toBeVisible();

  await section.getByRole("button", { name: "Edit medical details" }).click();
  const medicalDialog = page.getByRole("dialog", { name: "Medical details" });
  await medicalDialog.locator('textarea[name="allergies"]').fill(ALLERGY);
  await medicalDialog.getByRole("button", { name: "Save medical details" }).click();
  await expect(medicalDialog).toBeHidden();
  await expect(section.getByTestId("health-callout")).toContainText(ALLERGY);

  // Class teacher: allergy callout first, phone numbers as tel: links.
  const teacherContext = await browser.newContext();
  const teacher = await teacherContext.newPage();
  await signIn(teacher, SEED.emails.teacher, /\/teacher\/dashboard/);
  await teacher.goto(`/teacher/students/${learner.id}`);
  const callout = teacher.getByTestId("health-callout");
  await expect(callout).toContainText(ALLERGY);
  await expect(callout).toContainText("Mild asthma.");
  await expect(teacher.getByRole("link", { name: "+27 83 555 0142" })).toHaveAttribute("href", "tel:+27835550142");
  await expect(teacher.getByRole("button", { name: /edit|add contact|delete/i })).toHaveCount(0);
  await teacherContext.close();

  // Another class's teacher cannot open the learner (teacher2 teaches Grade 5B; drop her Grade 5 head role for this check).
  sql(`delete from public.grade_heads where profile_id = '${SEED.users.teacher2}';`);
  try {
    const otherContext = await browser.newContext();
    const other = await otherContext.newPage();
    await signIn(other, SEED.emails.teacher2, /\/teacher\/dashboard/);
    await other.goto(`/teacher/students/${learner.id}`);
    await expect(other.getByText("This page could not be found.")).toBeVisible();
    await expect(other.getByText(ALLERGY)).toHaveCount(0);
    await otherContext.close();
  } finally {
    sql(`insert into public.grade_heads (school_id, profile_id, grade) values ('${SEED.school}', '${SEED.users.teacher2}', 5) on conflict do nothing;`);
  }

  // Admin edits the parent's contact.
  const adminContext = await browser.newContext();
  const admin = await adminContext.newPage();
  await signIn(admin, SEED.emails.admin, /\/admin\/dashboard/);
  await admin.goto(`/admin/students/${learner.id}`);
  const card = admin.locator("section", { has: admin.getByRole("heading", { name: "Contacts and medical" }) });
  await expect(card.getByTestId("health-callout")).toContainText(ALLERGY);
  await card.getByRole("button", { name: "Edit Sipho Adeyemi" }).click();
  const editDialog = admin.getByRole("dialog", { name: "Edit contact" });
  await editDialog.locator('input[name="relationship"]').fill("Grandfather");
  await editDialog.getByRole("button", { name: "Save contact" }).click();
  await expect(editDialog).toBeHidden();
  await expect(card.getByText("Grandfather")).toBeVisible();
  await adminContext.close();

  // Audited with who made each change, without the health text.
  expect(
    sql(`select string_agg(a.action || ':' || p.role, ',' order by a.id) from public.audit_log a join public.profiles p on p.id = a.actor_id
         where a.entity in ('student_contact', 'student_medical') and a.details->>'student_id' = '${learner.id}';`),
  ).toBe("student_contact.created:parent,student_medical.updated:parent,student_contact.updated:admin");
  expect(sql(`select details->'changed' from public.audit_log where action = 'student_medical.updated' and actor_id = '${SEED.users.parent}';`)).toBe('["allergies"]');
  expect(sql(`select count(*) from public.audit_log where details::text ilike '%peanut%' or details::text ilike '%asthma%';`)).toBe("0");
});

test("admin deletes a contact after confirming", async ({ page }) => {
  await signIn(page, SEED.emails.admin, /\/admin\/dashboard/);
  await page.goto(`/admin/students/${learner.id}`);
  const card = page.locator("section", { has: page.getByRole("heading", { name: "Contacts and medical" }) });
  await card.getByRole("button", { name: "Delete Ngozi Adeyemi" }).click();
  const dialog = page.getByRole("dialog", { name: "Delete this contact?" });
  await dialog.getByRole("button", { name: "Yes, delete" }).click();
  // While the dialog is open the page is aria-hidden, so `card` (found by heading role) matches nothing; wait for it to close.
  await expect(dialog).toHaveCount(0);
  await expect(card.getByText("Ngozi Adeyemi")).toHaveCount(0);
  await expect.poll(() => sql(`select count(*) from public.student_contacts where id = '${SEED.contacts.amaraAunt}';`)).toBe("0");
  expect(sql(`select count(*) from public.audit_log where action = 'student_contact.deleted' and entity_id = '${SEED.contacts.amaraAunt}';`)).toBe("1");
});
