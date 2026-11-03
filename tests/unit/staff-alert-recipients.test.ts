import { describe, expect, it } from "vitest";
import { selectStaffRecipients, type StaffAlertCandidate } from "@/features/notifications/staff-recipients";

const candidate = (over: Partial<StaffAlertCandidate> = {}): StaffAlertCandidate => ({
  recipient_id: "a1",
  email: "admin@stjude.test",
  full_name: "Ann Admin",
  email_alerts: true,
  profile_status: "active",
  email_confirmed: true,
  incident_status: "submitted",
  student_first_name: "Lerato",
  teacher_name: "Tom Teacher",
  school_name: "Saint Jude's Academy",
  ...over,
});

describe("selectStaffRecipients", () => {
  it("includes an active, confirmed staff member with alerts on", () => {
    expect(selectStaffRecipients("submitted", [candidate()])).toEqual([
      { recipientId: "a1", email: "admin@stjude.test", firstName: "Lerato", teacherName: "Tom Teacher", schoolName: "Saint Jude's Academy" },
    ]);
  });

  it("emails every admin for a submitted update", () => {
    const picked = selectStaffRecipients("submitted", [candidate(), candidate({ recipient_id: "a2", email: "admin2@stjude.test" })]);
    expect(picked.map((r) => r.recipientId)).toEqual(["a1", "a2"]);
  });

  it("skips anyone who has switched alerts off", () => {
    const picked = selectStaffRecipients("submitted", [candidate({ email_alerts: false }), candidate({ recipient_id: "a2", email: "b@x.co" })]);
    expect(picked.map((r) => r.recipientId)).toEqual(["a2"]);
  });

  it("skips invited or deactivated accounts", () => {
    expect(
      selectStaffRecipients("submitted", [candidate({ profile_status: "invited" }), candidate({ recipient_id: "a2", profile_status: "deactivated" })]),
    ).toEqual([]);
  });

  it("skips unconfirmed or empty email addresses", () => {
    expect(selectStaffRecipients("submitted", [candidate({ email_confirmed: false }), candidate({ recipient_id: "a2", email: " " })])).toEqual([]);
  });

  it("trims the email address", () => {
    expect(selectStaffRecipients("submitted", [candidate({ email: "  admin@stjude.test " })])[0].email).toBe("admin@stjude.test");
  });

  it("lists each recipient once", () => {
    expect(selectStaffRecipients("submitted", [candidate(), candidate()])).toHaveLength(1);
  });

  it.each([
    ["submitted", "submitted"],
    ["changes_requested", "rejected"],
    ["approved", "approved"],
  ] as const)("sends %s emails only while the update is %s", (kind, status) => {
    expect(selectStaffRecipients(kind, [candidate({ incident_status: status })])).toHaveLength(1);
    for (const other of ["draft", "submitted", "approved", "rejected", "withdrawn"] as const) {
      if (other === status) continue;
      expect(selectStaffRecipients(kind, [candidate({ incident_status: other })])).toEqual([]);
    }
  });
});
