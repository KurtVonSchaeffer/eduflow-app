import { describe, expect, it } from "vitest";
import { audienceLabel, gradesInUse } from "@/features/announcements/audience";
import { announcementEmail } from "@/features/announcements/email-template";
import { selectAnnouncementRecipients, type AnnouncementCandidate } from "@/features/announcements/recipients";
import { announcementSchema, BODY_MAX, parseAnnouncementForm, TITLE_MAX } from "@/features/announcements/schemas";

const CLASS_ID = "00000000-0000-4000-8000-000000000011";

function form(fields: Record<string, string>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
}

describe("announcementSchema", () => {
  it("accepts a school-wide announcement and clears both targets", () => {
    const r = announcementSchema.safeParse({ title: " Sports day ", body: "Bring a hat.", audience: "school", grade: "4", classId: CLASS_ID });
    expect(r.success && r.data).toEqual({ title: "Sports day", body: "Bring a hat.", audience: "school", grade: null, classId: null, pinned: false, emailParents: false });
  });

  it("requires a grade for a grade announcement and keeps Grade R as 0", () => {
    expect(announcementSchema.safeParse({ title: "t", body: "b", audience: "grade", grade: "" }).error?.issues[0]).toMatchObject({ path: ["grade"], message: "Choose a grade." });
    const r = announcementSchema.safeParse({ title: "t", body: "b", audience: "grade", grade: "0", classId: CLASS_ID });
    expect(r.success && [r.data.grade, r.data.classId]).toEqual([0, null]);
  });

  it("rejects grades outside R to 12", () => {
    expect(announcementSchema.safeParse({ title: "t", body: "b", audience: "grade", grade: "13" }).success).toBe(false);
    expect(announcementSchema.safeParse({ title: "t", body: "b", audience: "grade", grade: "-1" }).success).toBe(false);
  });

  it("requires a valid class for a class announcement and drops the grade", () => {
    expect(announcementSchema.safeParse({ title: "t", body: "b", audience: "class" }).error?.issues[0]).toMatchObject({ path: ["classId"], message: "Choose a class." });
    expect(announcementSchema.safeParse({ title: "t", body: "b", audience: "class", classId: "not-a-uuid" }).success).toBe(false);
    const r = announcementSchema.safeParse({ title: "t", body: "b", audience: "class", classId: CLASS_ID, grade: "5" });
    expect(r.success && [r.data.grade, r.data.classId]).toEqual([null, CLASS_ID]);
  });

  it("rejects an unknown audience", () => {
    expect(announcementSchema.safeParse({ title: "t", body: "b", audience: "everyone" }).success).toBe(false);
  });

  it("enforces title and body lengths", () => {
    expect(announcementSchema.safeParse({ title: "   ", body: "b", audience: "school" }).success).toBe(false);
    expect(announcementSchema.safeParse({ title: "t".repeat(TITLE_MAX + 1), body: "b", audience: "school" }).success).toBe(false);
    expect(announcementSchema.safeParse({ title: "t".repeat(TITLE_MAX), body: "b", audience: "school" }).success).toBe(true);
    expect(announcementSchema.safeParse({ title: "t", body: "", audience: "school" }).success).toBe(false);
    expect(announcementSchema.safeParse({ title: "t", body: "b".repeat(BODY_MAX + 1), audience: "school" }).success).toBe(false);
  });

  it("normalises CRLF line breaks before counting", () => {
    const body = "a\r\n".repeat(BODY_MAX / 2 - 1) + "a";
    const r = announcementSchema.safeParse({ title: "t", body, audience: "school" });
    expect(r.success).toBe(true);
    expect(r.success && r.data.body.includes("\r")).toBe(false);
  });
});

describe("parseAnnouncementForm", () => {
  it("reads checkboxes as on/off", () => {
    const on = parseAnnouncementForm(form({ title: "t", body: "b", audience: "school", pinned: "on", emailParents: "on" }));
    expect(on.success && [on.data.pinned, on.data.emailParents]).toEqual([true, true]);
    const off = parseAnnouncementForm(form({ title: "t", body: "b", audience: "school" }));
    expect(off.success && [off.data.pinned, off.data.emailParents]).toEqual([false, false]);
  });
});

describe("audience helpers", () => {
  it("labels each audience", () => {
    expect(audienceLabel({ audience: "school", grade: null, className: null })).toBe("Whole school");
    expect(audienceLabel({ audience: "grade", grade: 0, className: null })).toBe("Grade R");
    expect(audienceLabel({ audience: "grade", grade: 7, className: null })).toBe("Grade 7");
    expect(audienceLabel({ audience: "class", grade: null, className: "Grade 5A" })).toBe("Grade 5A");
    expect(audienceLabel({ audience: "class", grade: null, className: null })).toBe("One class");
  });

  it("lists distinct grades in use, lowest first", () => {
    expect(gradesInUse([{ grade: 5 }, { grade: null }, { grade: 0 }, { grade: 5 }, { grade: 12 }])).toEqual([0, 5, 12]);
  });
});

const candidate = (over: Partial<AnnouncementCandidate> = {}): AnnouncementCandidate => ({
  guardian_id: "g1",
  email: "parent@stjude.test",
  email_alerts: true,
  profile_status: "active",
  email_confirmed: true,
  school_name: "Saint Jude's Academy",
  school_alerts: true,
  title: "Sports day",
  ...over,
});

describe("selectAnnouncementRecipients", () => {
  it("includes an active, confirmed parent with alerts on", () => {
    expect(selectAnnouncementRecipients([candidate()])).toEqual([{ guardianId: "g1", email: "parent@stjude.test" }]);
  });

  it("returns nobody when the school has parent emails off", () => {
    expect(selectAnnouncementRecipients([candidate({ school_alerts: false })])).toEqual([]);
  });

  it("skips parents with alerts off, inactive accounts, or unconfirmed or empty emails", () => {
    const picked = selectAnnouncementRecipients([
      candidate({ guardian_id: "off", email_alerts: false }),
      candidate({ guardian_id: "invited", profile_status: "invited" }),
      candidate({ guardian_id: "deactivated", profile_status: "deactivated" }),
      candidate({ guardian_id: "unconfirmed", email_confirmed: false }),
      candidate({ guardian_id: "blank", email: "  " }),
      candidate({ guardian_id: "ok", email: " ok@x.co " }),
    ]);
    expect(picked).toEqual([{ guardianId: "ok", email: "ok@x.co" }]);
  });

  it("emails each parent once", () => {
    expect(selectAnnouncementRecipients([candidate(), candidate()])).toHaveLength(1);
  });
});

describe("announcementEmail", () => {
  const content = announcementEmail({
    title: 'Sports <day>\nmoved',
    schoolName: "Saint Jude's Academy",
    readUrl: "https://app.example/parent/announcements",
    settingsUrl: "https://app.example/parent/settings",
  });

  it("has the title and a sign-in link", () => {
    expect(content.subject).toBe("New announcement: Sports <day> moved");
    expect(content.text).toContain("Sign in to read it: https://app.example/parent/announcements");
    expect(content.html).toContain('href="https://app.example/parent/announcements"');
    expect(content.html).toContain("Sign in to read it");
    expect(content.text).toContain("https://app.example/parent/settings");
  });

  it("escapes the title in HTML", () => {
    expect(content.html).toContain("Sports &lt;day&gt; moved");
    expect(content.html).not.toContain("<day>");
  });

  it("never includes anything but the allowed fields", () => {
    const withBody = announcementEmail({
      title: "t",
      schoolName: "s",
      readUrl: "https://a/x",
      settingsUrl: "https://a/y",
      body: "Secret body text",
    } as Parameters<typeof announcementEmail>[0]);
    expect(`${withBody.text}${withBody.html}`).not.toContain("Secret body text");
  });
});
