import { describe, expect, it } from "vitest";
import { staffAlertEmail, type StaffAlertInput } from "@/features/notifications/staff-email-template";

const site = "https://app.eduflow.test";
const id = "00000000-0000-4000-8000-000000000052";

const submitted: StaffAlertInput = {
  kind: "submitted",
  firstName: "Lerato",
  teacherName: "Tom Teacher",
  schoolName: "Saint Jude's Academy",
  incidentUrl: `${site}/admin/incidents/${id}`,
  settingsUrl: `${site}/admin/settings`,
};
const changes: StaffAlertInput = {
  ...submitted,
  kind: "changes_requested",
  incidentUrl: `${site}/teacher/incidents/${id}`,
  settingsUrl: `${site}/teacher/settings`,
};
const approved: StaffAlertInput = { ...changes, kind: "approved" };

describe("staffAlertEmail", () => {
  it("submitted: tells admins who submitted an update and links to the review page", () => {
    const { subject, text, html } = staffAlertEmail(submitted);
    expect(subject).toBe("Update to review: Lerato");
    expect(text).toContain("Tom Teacher submitted an update about Lerato. Sign in to review it.");
    expect(text).toContain(submitted.incidentUrl);
    expect(html).toContain(`href="${submitted.incidentUrl}"`);
    expect(html).toContain(`href="${submitted.settingsUrl}"`);
  });

  it("changes requested: tells the teacher to sign in to see the note", () => {
    const { subject, text, html } = staffAlertEmail(changes);
    expect(subject).toBe("Changes requested: Lerato");
    expect(text).toContain("Sign in to see the note.");
    expect(text).toContain(changes.incidentUrl);
    expect(html).toContain(`href="${changes.incidentUrl}"`);
  });

  it("approved: tells the teacher the update was shared with parents", () => {
    const { subject, text } = staffAlertEmail(approved);
    expect(subject).toBe("Shared with parents: Lerato");
    expect(text).toContain("Your update about Lerato was approved and shared with parents.");
    expect(text).toContain(approved.incidentUrl);
  });

  it.each([submitted, changes, approved])("$kind: footer explains how to turn the emails off", (input) => {
    const { text, html } = staffAlertEmail(input);
    expect(text).toMatch(/turn these emails off/i);
    expect(text).toContain(input.settingsUrl);
    expect(html).toMatch(/turn these emails off/i);
    expect(html).toContain(`href="${input.settingsUrl}"`);
  });

  it.each([submitted, changes, approved])("$kind: plain copy without exclamation marks", (input) => {
    const { subject, text, html } = staffAlertEmail(input);
    for (const part of [subject, text, html.replace(/<!doctype html>/i, "")]) expect(part).not.toContain("!");
  });

  it("escapes names and links in the HTML body", () => {
    const { html } = staffAlertEmail({
      ...submitted,
      firstName: "<script>x</script>",
      teacherName: "Tom & <b>Co</b>",
      schoolName: "A & B <School>",
      incidentUrl: 'https://x.test/"onmouseover="y',
    });
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<b>");
    expect(html).toContain("&lt;script&gt;x&lt;/script&gt;");
    expect(html).toContain("Tom &amp; &lt;b&gt;Co&lt;/b&gt;");
    expect(html).toContain("A &amp; B &lt;School&gt;");
    expect(html).not.toContain('"onmouseover="');
  });

  it("strips line breaks from the subject so headers cannot be injected", () => {
    expect(staffAlertEmail({ ...submitted, firstName: "Lerato\r\nBcc: x@y.z" }).subject).toBe("Update to review: Lerato Bcc: x@y.z");
  });

  it("falls back to 'A teacher' when the teacher's name is blank", () => {
    expect(staffAlertEmail({ ...submitted, teacherName: "  " }).text).toContain("A teacher submitted an update about Lerato.");
  });

  it("ignores any incident fields passed in, so no incident details can leak", () => {
    for (const base of [submitted, changes, approved]) {
      const leaky = { ...base, title: "Playground fight", description: "Staff only", reviewNote: "Add the time", parentSummary: "Bit another learner" };
      const { subject, text, html } = staffAlertEmail(leaky);
      for (const part of [subject, text, html]) {
        for (const secret of ["Playground fight", "Staff only", "Add the time", "Bit another learner"]) expect(part).not.toContain(secret);
      }
    }
  });
});
