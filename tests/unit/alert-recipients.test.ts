import { describe, expect, it } from "vitest";
import { selectAlertRecipients, type AlertCandidate } from "@/features/notifications/recipients";

const candidate = (over: Partial<AlertCandidate> = {}): AlertCandidate => ({
  guardian_id: "g1",
  email: "parent@stjude.test",
  email_alerts: true,
  profile_status: "active",
  email_confirmed: true,
  already_notified: false,
  student_id: "s1",
  student_first_name: "Lerato",
  school_name: "Saint Jude's Academy",
  school_alerts: true,
  incident_status: "approved",
  ...over,
});

describe("selectAlertRecipients", () => {
  it("includes an active, confirmed parent with alerts on when the school has alerts on", () => {
    expect(selectAlertRecipients([candidate()])).toEqual([
      { guardianId: "g1", email: "parent@stjude.test", studentId: "s1", firstName: "Lerato", schoolName: "Saint Jude's Academy" },
    ]);
  });

  it("returns nobody when the school has switched alerts off", () => {
    expect(selectAlertRecipients([candidate({ school_alerts: false })])).toEqual([]);
  });

  it("skips a parent who has switched alerts off", () => {
    const picked = selectAlertRecipients([candidate({ email_alerts: false }), candidate({ guardian_id: "g2", email: "b@x.co" })]);
    expect(picked.map((r) => r.guardianId)).toEqual(["g2"]);
  });

  it("skips invited or deactivated accounts", () => {
    expect(selectAlertRecipients([candidate({ profile_status: "invited" }), candidate({ guardian_id: "g2", profile_status: "deactivated" })])).toEqual([]);
  });

  it("skips unconfirmed or empty email addresses", () => {
    expect(selectAlertRecipients([candidate({ email_confirmed: false }), candidate({ guardian_id: "g2", email: " " })])).toEqual([]);
  });

  it("skips parents already notified for this incident", () => {
    expect(selectAlertRecipients([candidate({ already_notified: true })])).toEqual([]);
  });

  it("returns nobody unless the incident is approved", () => {
    for (const status of ["draft", "submitted", "rejected", "withdrawn"] as const) {
      expect(selectAlertRecipients([candidate({ incident_status: status })])).toEqual([]);
    }
  });

  it("lists each guardian once and trims the address", () => {
    const picked = selectAlertRecipients([candidate({ email: " parent@stjude.test " }), candidate()]);
    expect(picked).toHaveLength(1);
    expect(picked[0].email).toBe("parent@stjude.test");
  });
});
