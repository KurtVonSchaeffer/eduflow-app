import { describe, expect, it } from "vitest";
import {
  ATTENDANCE_EXPORT_HEADER,
  attendanceExportFilename,
  attendanceExportRow,
  attendanceToCsv,
  parseAttendanceExportFilters,
  type ExportAttendance,
} from "@/features/attendance/csv";
import { absenceAlertEmail } from "@/features/attendance/email-template";
import {
  addDays,
  canEditRegister,
  countStatuses,
  formatSchoolDate,
  isAttendanceStatus,
  isWeekend,
  nextStatus,
  reasonsByLearner,
  registerDate,
  registerPayload,
  sastTime,
  sastToday,
  schoolDaysBack,
  yearStart,
} from "@/features/attendance/logic";
import { selectAbsenceRecipients, type AbsenceCandidate } from "@/features/attendance/recipients";
import { parseCsv } from "@/features/roster/import/csv";

describe("status cycling", () => {
  it("goes Present → Absent → Late → Excused → Present", () => {
    expect(nextStatus("present")).toBe("absent");
    expect(nextStatus("absent")).toBe("late");
    expect(nextStatus("late")).toBe("excused");
    expect(nextStatus("excused")).toBe("present");
  });

  it("recognises statuses", () => {
    expect(isAttendanceStatus("late")).toBe(true);
    expect(isAttendanceStatus("asleep")).toBe(false);
    expect(isAttendanceStatus(undefined)).toBe(false);
  });
});

describe("school dates (SAST, UTC+2)", () => {
  it("today rolls over at 22:00 UTC", () => {
    expect(sastToday(new Date("2026-11-01T21:59:00Z"))).toBe("2026-11-01");
    expect(sastToday(new Date("2026-11-01T22:00:00Z"))).toBe("2026-11-02");
  });

  it("formats the time in SAST", () => {
    expect(sastTime("2026-11-02T06:05:00Z")).toBe("08:05");
  });

  it("adds days across months and years", () => {
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("knows weekends", () => {
    expect(isWeekend("2026-11-01")).toBe(true); // Sunday
    expect(isWeekend("2026-11-02")).toBe(false); // Monday
    expect(formatSchoolDate("2026-11-02")).toBe("Mon, 2 Nov 2026");
  });

  it("counts school days back, skipping weekends", () => {
    expect(schoolDaysBack("2026-11-06", 5)).toBe("2026-11-02"); // Fri → Mon
    expect(schoolDaysBack("2026-11-06", 6)).toBe("2026-10-30");
    expect(schoolDaysBack("2026-11-08", 1)).toBe("2026-11-06"); // Sunday → Friday
    expect(schoolDaysBack("2026-11-06", 1)).toBe("2026-11-06");
  });

  it("this year starts on 1 January but at most 120 days back", () => {
    expect(yearStart("2026-02-10")).toBe("2026-01-01");
    expect(yearStart("2026-11-01")).toBe(addDays("2026-11-01", -120));
  });
});

describe("register date and editing", () => {
  const today = "2026-11-02";

  it("uses a valid past date, else today", () => {
    expect(registerDate("2026-10-30", today)).toBe("2026-10-30");
    expect(registerDate(["2026-10-29", "x"], today)).toBe("2026-10-29");
    expect(registerDate(undefined, today)).toBe(today);
    expect(registerDate("2026-11-03", today)).toBe(today); // future
    expect(registerDate("2026-02-30", today)).toBe(today); // not a date
    expect(registerDate("02/11/2026", today)).toBe(today);
  });

  it("teachers edit only today; admins any day; archived never", () => {
    expect(canEditRegister("teacher", today, today, false)).toBe(true);
    expect(canEditRegister("teacher", "2026-11-01", today, false)).toBe(false);
    expect(canEditRegister("admin", "2026-10-01", today, false)).toBe(true);
    expect(canEditRegister("admin", "2026-11-03", today, false)).toBe(false);
    expect(canEditRegister("admin", today, today, true)).toBe(false);
  });
});

describe("summary counts and payload", () => {
  it("counts each status", () => {
    expect(countStatuses([{ status: "present" }, { status: "absent" }, { status: "absent" }, { status: "late" }])).toEqual({
      present: 1,
      absent: 2,
      late: 1,
      excused: 0,
      total: 4,
    });
    expect(countStatuses([]).total).toBe(0);
  });

  it("trims notes and leaves empty ones out", () => {
    expect(
      registerPayload([
        { studentId: "a", status: "late", note: "  Bus  " },
        { studentId: "b", status: "present", note: "   " },
      ]),
    ).toEqual([
      { student_id: "a", status: "late", note: "Bus" },
      { student_id: "b", status: "present" },
    ]);
  });
});

describe("attendance export", () => {
  const today = "2026-11-02";
  const p = (q: string) => parseAttendanceExportFilters(new URLSearchParams(q), today);

  it("defaults to today and accepts a range and class", () => {
    expect(p("")).toEqual({ ok: true, filters: { from: today, to: today, classId: null } });
    expect(p("from=2026-10-01&to=2026-10-31&classId=00000000-0000-4000-8000-00000000000B")).toEqual({
      ok: true,
      filters: { from: "2026-10-01", to: "2026-10-31", classId: "00000000-0000-4000-8000-00000000000b" },
    });
  });

  it("refuses bad ranges", () => {
    expect(p("from=2026-10-31&to=2026-10-01").ok).toBe(false);
    expect(p("to=2026-11-03").ok).toBe(false);
    expect(p("from=2024-01-01&to=2026-11-01").ok).toBe(false);
    expect(p("from=nope").ok).toBe(false);
    expect(p("classId=nope").ok).toBe(false);
  });

  const row: ExportAttendance = {
    date: "2026-11-02",
    status: "absent",
    note: "=HYPERLINK(\"x\")",
    recorded_at: "2026-11-02T06:05:00Z",
    students: { first_name: "Amara", last_name: "Adeyemi", admission_number: "SJA-001" },
    classes: { name: "Grade 5A", grade: 5 },
    recorder: { full_name: "Thandi Mokoena" },
  };

  it("builds one row per record", () => {
    expect(attendanceExportRow(row)).toEqual([
      "2026-11-02",
      "Amara Adeyemi",
      "SJA-001",
      "Grade 5A",
      "Grade 5",
      "Absent",
      '=HYPERLINK("x")',
      "Thandi Mokoena",
      "2026-11-02 08:05",
    ]);
  });

  it("writes a BOM, CRLF and neutralises formulas", () => {
    const csv = attendanceToCsv([row]);
    expect(csv.startsWith("﻿")).toBe(true);
    expect(csv.endsWith("\r\n")).toBe(true);
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
    expect(parseCsv(csv)[0].cells).toEqual([...ATTENDANCE_EXPORT_HEADER]);
  });

  it("names the file after the range", () => {
    expect(attendanceExportFilename({ from: today, to: today, classId: null })).toBe("eduflow-attendance-2026-11-02.csv");
    expect(attendanceExportFilename({ from: "2026-10-01", to: today, classId: null })).toBe("eduflow-attendance-2026-10-01-to-2026-11-02.csv");
  });
});

describe("absence emails", () => {
  const base: AbsenceCandidate = {
    guardian_id: "g1",
    email: "parent@example.test",
    email_alerts: true,
    profile_status: "active",
    email_confirmed: true,
    student_id: "s1",
    student_first_name: "Amara",
    school_name: "Saint Jude's",
    school_alerts: true,
    attendance_status: "absent",
  };

  it("emails eligible parents once per learner", () => {
    expect(selectAbsenceRecipients([base, base])).toEqual([
      { guardianId: "g1", email: "parent@example.test", studentId: "s1", firstName: "Amara", schoolName: "Saint Jude's" },
    ]);
  });

  it.each([
    ["school setting off", { school_alerts: false }],
    ["parent opted out", { email_alerts: false }],
    ["not active", { profile_status: "invited" as const }],
    ["not confirmed", { email_confirmed: false }],
    ["no longer absent", { attendance_status: "present" as const }],
    ["blank email", { email: "  " }],
  ])("skips when %s", (_label, patch) => {
    expect(selectAbsenceRecipients([{ ...base, ...patch }])).toEqual([]);
  });

  it("says only the first name and nothing else", () => {
    const email = absenceAlertEmail({
      firstName: "Amara\r\nBcc: x",
      schoolName: "Saint Jude's",
      childUrl: "https://app.test/parent/children/s1",
      settingsUrl: "https://app.test/parent/settings",
    });
    expect(email.subject).toBe("Amara Bcc: x was marked absent today");
    expect(email.text).toContain("was marked absent today. Sign in for details.");
    expect(email.text).toContain("https://app.test/parent/children/s1");
    expect(email.html).toContain("Saint Jude&#39;s");
  });
});

it("keeps every reason when a parent's absence reports overlap", () => {
  const reports = [
    { student_id: "a", reason: "Fever" },
    { student_id: "a", reason: "" },
    { student_id: "a", reason: "Clinic visit" },
    { student_id: "b", reason: "" },
  ];
  expect([...reasonsByLearner(reports)]).toEqual([["a", "Fever; Clinic visit"], ["b", ""]]);
});
