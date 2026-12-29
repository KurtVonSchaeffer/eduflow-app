import { beforeEach, describe, expect, it, vi } from "vitest";
import { messagesNavItem, parentNav } from "@/components/shell/nav-items";
import { absenceSchema } from "@/features/absences/schemas";
import { audienceLabel } from "@/features/announcements/audience";
import { formatSchoolDate } from "@/features/attendance/logic";
import { addChildSchema, CAPTCHA_FAILED, signUpParentSchema } from "@/features/auth/schemas";
import { balanceLabel } from "@/features/fees/money";
import { contactSchema, medicalSchema } from "@/features/learner-care/schemas";
import { messageSchema } from "@/features/messages/schemas";
import { newUpdatesLabel } from "@/features/read-receipts/logic";
import { formatDate, formatDateTime } from "@/lib/format";
import { english, translatorIn, translatorOf } from "@/lib/i18n";
import { af } from "@/lib/i18n/af";

const lookup = vi.fn();
vi.mock("@/lib/auth", () => ({ getProfile: vi.fn() }));
vi.mock("@/lib/supabase/admin", async () => {
  // The real client over a fake network, so its own time-out and retry behaviour is what's tested.
  const { createClient } = await import("@supabase/supabase-js");
  return { createAdminSupabase: () => createClient("http://db.test", "key", { global: { fetch: lookup } }) };
});
const found = (rows: object[]) => async () => Response.json(rows);
const { translatorForEmail, translatorsForEmails } = await import("@/lib/i18n/server");
const t = translatorIn("af");

describe("the Afrikaans list", () => {
  const names = (text: string) => [...new Set(text.match(/\{\w+\}/g))].sort();
  it.each(Object.entries(af))("translates %j with the same names", (phrase, translation) => {
    expect(translation.trim()).not.toBe("");
    expect(names(translation)).toEqual(names(phrase));
  });

  it("has every item in the parent menu", () => {
    for (const item of [...parentNav, messagesNavItem("parent", 0)]) expect(af).toHaveProperty([item.label]);
  });

  it("has every message the parent forms can give", () => {
    const long = "x".repeat(3000);
    const today = "2027-01-20";
    const contact = { name: "A", relationship: "Ma", phone: "1", altPhone: "", email: "", priority: "1", notes: "" };
    const results = [
      ...["", long].flatMap((v) => [
        contactSchema.safeParse({ name: v, relationship: v, phone: v, altPhone: long, email: long, priority: "9", notes: long }),
        messageSchema.safeParse({ body: v }),
      ]),
      contactSchema.safeParse({ ...contact, phone: "abc", altPhone: "abc", email: "abc", priority: "x" }),
      contactSchema.safeParse({ ...contact, priority: "1.5" }),
      medicalSchema.safeParse({ allergies: long, conditions: long, medication: long, doctor_name: long, doctor_phone: long, notes: long }),
      addChildSchema.safeParse({ code: "x" }),
      signUpParentSchema.safeParse({ fullName: "", email: "x", password: "x", code: "x" }),
      signUpParentSchema.safeParse({ fullName: long, email: "x", password: "x", code: "x" }),
      ...[
        {},
        { fromDate: "x", toDate: "x", reason: long },
        { fromDate: "2027-01-19", toDate: "2027-01-18", reason: "" },
        { fromDate: "2028-01-19", toDate: "2028-01-19", reason: "" },
        { fromDate: today, toDate: "2027-12-01", reason: "" },
      ].map((v) => absenceSchema(today).safeParse(v)),
    ];
    const messages = results.flatMap((r) => r.error?.issues.map((i) => i.message) ?? []);
    expect(messages.length).toBeGreaterThan(20);
    expect([...new Set(messages)].filter((m) => !Object.hasOwn(af, m))).toEqual([]);
    expect(af).toHaveProperty([CAPTCHA_FAILED]);
  });
});

describe("translating", () => {
  it("fills in names as they are", () => {
    expect(t("{name}'s teachers", { name: "$& {name}" })).toBe("$& {name} se onderwysers");
    expect(english("{name}'s teachers", { name: "Lerato" })).toBe("Lerato's teachers");
  });

  it("leaves unknown text in English", () => {
    expect(t.message("Something new")).toBe("Something new");
    expect(t.message("toString")).toBe("toString");
    expect(t.message("Write a message.")).toBe("Skryf 'n boodskap.");
  });

  it("is only for parents", () => {
    expect(translatorOf({ role: "parent", language: "af" }).language).toBe("af");
    expect(translatorOf({ role: "teacher", language: "af" }).language).toBe("en");
    expect(translatorOf(null).language).toBe("en");
    expect(translatorIn("xx").language).toBe("en");
  });

  it("writes dates, amounts and labels", () => {
    expect(formatSchoolDate("2027-03-01", "af")).toBe("Ma, 1 Mrt 2027");
    expect(formatSchoolDate("2027-10-08", "af")).toBe("Vr, 8 Okt 2027");
    expect(formatDate("2026-12-20T10:00:00Z", "af")).toBe("20 Des 2026");
    expect(formatDateTime("2026-05-20T10:00:00Z", "af")).toBe("20 Mei 2026, 12:00");
    expect(balanceLabel(5000, t)).toBe("R\u00a050.00 verskuldig");
    expect(audienceLabel({ audience: "grade", grade: 4, className: null }, t)).toBe("Graad 4");
    expect(audienceLabel({ audience: "grade", grade: 0, className: null }, t)).toBe("Graad R");
    expect(newUpdatesLabel(1, t)).toBe("1 nuwe berig");
    expect(newUpdatesLabel(3, t)).toBe("3 nuwe berigte");
  });
});

describe("translatorForEmail", () => {
  beforeEach(() => {
    lookup.mockReset();
  });

  it("uses the parent's language", async () => {
    lookup.mockImplementation(found([{ email: "a@x.test", role: "parent", language: "af" }]));
    expect((await translatorForEmail("a@x.test")).language).toBe("af");
  });

  it("looks a whole school up 100 at a time, and only the part that fails is in English", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const emails = Array.from({ length: 250 }, (_, i) => `p${i}@x.test`);
    const all = emails.map((email) => ({ email, role: "parent", language: "af" }));
    lookup.mockImplementationOnce(found(all.slice(0, 100))).mockRejectedValueOnce(new Error("down")).mockImplementationOnce(found(all.slice(200)));
    const translatorFor = await translatorsForEmails(emails);
    expect(lookup).toHaveBeenCalledTimes(3);
    expect(["p0@x.test", "p150@x.test", "p249@x.test"].map((e) => translatorFor(e).language)).toEqual(["af", "en", "af"]);
    log.mockRestore();
  });

  it("falls back to English, so the email still goes out", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    lookup.mockRejectedValue(new Error("down"));
    expect((await translatorForEmail("a@x.test")).language).toBe("en");
    lookup.mockImplementation(found([]));
    expect((await translatorForEmail("a@x.test")).language).toBe("en");
    log.mockRestore();
  });

  it("stops waiting for a lookup that hangs", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const limit = vi.spyOn(AbortSignal, "timeout").mockImplementation(() => AbortSignal.abort(new DOMException("", "TimeoutError")));
    lookup.mockImplementation((_url: string, init: RequestInit) => new Promise((_resolve, reject) => {
      if (init.signal?.aborted) reject(init.signal.reason);
    }));
    expect((await translatorForEmail("a@x.test")).language).toBe("en");
    expect(limit).toHaveBeenCalledWith(3000);
    limit.mockRestore();
    log.mockRestore();
  });
});
