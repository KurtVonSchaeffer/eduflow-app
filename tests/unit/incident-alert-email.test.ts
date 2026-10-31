import { describe, expect, it } from "vitest";
import { escapeHtml, incidentAlertEmail } from "@/features/notifications/email-template";

const base = {
  firstName: "Lerato",
  schoolName: "Saint Jude's Academy",
  childUrl: "https://app.eduflow.test/parent/children/00000000-0000-4000-8000-000000000021",
  settingsUrl: "https://app.eduflow.test/parent/settings",
};

describe("escapeHtml", () => {
  it("escapes the five HTML-significant characters", () => {
    expect(escapeHtml(`<a href="x">Tom & Jerry's</a>`)).toBe("&lt;a href=&quot;x&quot;&gt;Tom &amp; Jerry&#39;s&lt;/a&gt;");
  });
});

describe("incidentAlertEmail", () => {
  it("builds the subject from the learner's first name", () => {
    expect(incidentAlertEmail(base).subject).toBe("New update about Lerato");
  });

  it("plain-text body names the school, the learner, the sign-in link and how to turn alerts off", () => {
    const { text } = incidentAlertEmail(base);
    expect(text).toContain("Saint Jude's Academy has shared a new update about Lerato. Sign in to EduFlow to read it.");
    expect(text).toContain(base.childUrl);
    expect(text).toContain(base.settingsUrl);
    expect(text).toMatch(/turn these emails off/i);
  });

  it("HTML body has a button link to the child page and the opt-out note", () => {
    const { html } = incidentAlertEmail(base);
    expect(html).toContain(`href="${base.childUrl}"`);
    expect(html).toContain(`href="${base.settingsUrl}"`);
    expect(html).toContain("Saint Jude&#39;s Academy has shared a new update about Lerato.");
    expect(html).toMatch(/turn these emails off/i);
  });

  it("uses plain copy without exclamation marks", () => {
    const { subject, text, html } = incidentAlertEmail(base);
    for (const part of [subject, text, html.replace(/<!doctype html>/i, "")]) expect(part).not.toContain("!");
  });

  it("escapes names and links in the HTML body", () => {
    const { html } = incidentAlertEmail({
      ...base,
      firstName: "<script>x</script>",
      schoolName: "A & B <School>",
      childUrl: 'https://x.test/"onmouseover="y',
    });
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;x&lt;/script&gt;");
    expect(html).toContain("A &amp; B &lt;School&gt;");
    expect(html).not.toContain('"onmouseover="');
  });

  it("strips line breaks from the subject so headers cannot be injected", () => {
    expect(incidentAlertEmail({ ...base, firstName: "Lerato\r\nBcc: x@y.z" }).subject).toBe("New update about Lerato Bcc: x@y.z");
  });

  it("ignores any incident fields passed in, so no incident details can leak", () => {
    const leaky = { ...base, parentSummary: "Bit another learner at break", title: "Playground fight", description: "Staff only" };
    const { subject, text, html } = incidentAlertEmail(leaky);
    for (const part of [subject, text, html]) {
      expect(part).not.toContain("Bit another learner");
      expect(part).not.toContain("Playground fight");
      expect(part).not.toContain("Staff only");
    }
  });
});
