import { beforeEach, describe, expect, it, vi } from "vitest";
import { translatorIn } from "@/lib/i18n";

const sendMail = vi.fn<(message: { to: string; subject: string; text: string; html: string }) => Promise<{ ok: true } | { ok: false; error: string }>>(async () => ({ ok: true }));
const rpc = vi.fn();
const upsert = vi.fn<(row: object) => Promise<{ error: { message: string } | null }>>(async () => ({ error: null }));
const match = vi.fn<(row: object) => Promise<{ error: { message: string } | null }>>(async () => ({ error: null }));
const from = vi.fn(() => ({ upsert, delete: () => ({ match }) }));
vi.mock("@/lib/mailer", () => ({ sendMail }));
vi.mock("@/lib/env", () => ({ mailEnv: () => ({ smtpUrl: "smtp://x", from: "x" }), pushEnv: () => null, publicEnv: () => ({ NEXT_PUBLIC_SITE_URL: "https://site.test/" }) }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminSupabase: () => ({ rpc, from }) }));
const language = vi.fn(async () => "en");
const translatorsForEmails = vi.fn(async (emails: readonly string[]) => {
  const t = translatorIn(await language());
  return (email: string) => (emails.includes(email) ? t : translatorIn("en"));
});
vi.mock("@/lib/i18n/server", () => ({ translatorsForEmails }));

const continueAlerts = vi.fn(async () => {});
vi.mock("@/features/messages/continue-alerts", () => ({ continueAlerts }));

const { sendContactAlerts } = await import("@/features/messages/send-contact-alerts");
const row = { email: "a@x.test", school_name: "Alpha", first_name: "Lerato", student_id: "s1", parent_id: "p1" };

/** An rpc result read a page at a time with .range(). */
const pages = (rows: unknown[]) => ({ range: async (from: number, to: number) => ({ data: rows.slice(from, to + 1), error: null }) });

beforeEach(() => vi.clearAllMocks());

it("links a teacher to the conversation and names only the learner", async () => {
  rpc.mockResolvedValue({ data: [{ ...row, from_parent: true }], error: null });
  await sendContactAlerts("message", "m1");
  expect(rpc).toHaveBeenCalledWith("message_alert_recipients", { p_message: "m1" });
  const mail = sendMail.mock.calls[0][0];
  expect(mail).toMatchObject({ to: "a@x.test", subject: "New message about Lerato" });
  expect(mail.text).toContain("https://site.test/teacher/messages/s1/p1");
  expect(mail.text).toContain("https://site.test/teacher/settings");
});

it("links a parent to their own pages", async () => {
  rpc.mockResolvedValueOnce({ data: [{ ...row, from_parent: false }], error: null });
  await sendContactAlerts("message", "m1");
  rpc.mockResolvedValueOnce({ data: [row], error: null });
  await sendContactAlerts("photo", "a1");
  expect(sendMail.mock.calls[0][0].text).toContain("https://site.test/parent/messages/s1");
  expect(sendMail.mock.calls[1][0]).toMatchObject({ subject: "New photo of Lerato" });
  expect(sendMail.mock.calls[1][0].text).toContain("https://site.test/parent/children/s1");
});

it("emails a parent once about homework, naming their children in the class", async () => {
  const parent = { email: "a@x.test", school_name: "Alpha" };
  rpc.mockReturnValueOnce(pages([{ ...parent, first_names: ["Ayanda", "Lerato"], student_ids: ["s1", "s2"] }]));
  await sendContactAlerts("homework", "h1");
  expect(rpc).toHaveBeenCalledWith("homework_alert_recipients", { p_homework: "h1" });
  const mail = sendMail.mock.calls[0][0];
  expect(mail).toMatchObject({ to: "a@x.test", subject: "New homework for Ayanda and Lerato" });
  expect(mail.text).toContain("There is new homework for Ayanda and Lerato in EduFlow.");
  expect(mail.text).toContain("https://site.test/parent/dashboard");
  expect(mail.text).toContain("https://site.test/parent/settings");
});

it("writes to a parent in Afrikaans when they chose it", async () => {
  language.mockResolvedValueOnce("af");
  rpc.mockReturnValueOnce(pages([{ email: "a@x.test", school_name: "Alpha", first_names: ["Ayanda", "Lerato"], student_ids: ["s1", "s2"] }]));
  await sendContactAlerts("homework", "h1");
  const mail = sendMail.mock.calls[0][0];
  expect(mail.subject).toBe("Nuwe huiswerk vir Ayanda en Lerato");
  expect(mail.html).toContain('<html lang="af">');
  expect(mail.text).not.toMatch(/Sign in|Settings/);
});

it("links a fee email to the only child it is about", async () => {
  rpc.mockReturnValueOnce(pages([{ email: "a@x.test", school_name: "Alpha", first_names: ["Lerato"], student_ids: ["s1"] }]));
  await sendContactAlerts("fee", "f1");
  expect(rpc).toHaveBeenCalledWith("fee_alert_recipients", { p_charge: "f1" });
  expect(sendMail.mock.calls[0][0]).toMatchObject({ subject: "New school fee for Lerato" });
  expect(sendMail.mock.calls[0][0].text).toContain("https://site.test/parent/children/s1");
});

it("tells a parent about a new report card, without any marks", async () => {
  rpc.mockReturnValueOnce(pages([{ email: "a@x.test", school_name: "Alpha", first_names: ["Lerato"], student_ids: ["s1"] }]));
  await sendContactAlerts("report", "r1");
  expect(rpc).toHaveBeenCalledWith("report_alert_recipients", { p_release: "r1" });
  expect(sendMail.mock.calls[0][0]).toMatchObject({ subject: "New report card for Lerato" });
  expect(sendMail.mock.calls[0][0].text).toContain("https://site.test/parent/children/s1");
});

it("sends a parent to their home page to answer a permission slip", async () => {
  rpc.mockReturnValueOnce(pages([{ email: "a@x.test", school_name: "Alpha", first_names: ["Lerato"], student_ids: ["s1"] }]));
  await sendContactAlerts("slip", "p1");
  expect(rpc).toHaveBeenCalledWith("slip_alert_recipients", { p_slip: "p1" });
  expect(sendMail.mock.calls[0][0]).toMatchObject({ subject: "New permission slip for Lerato" });
  expect(sendMail.mock.calls[0][0].text).toContain("https://site.test/parent/dashboard");
});

it("says a reminder is one", async () => {
  rpc.mockReturnValueOnce(pages([{ email: "a@x.test", school_name: "Alpha", first_names: ["Lerato"], student_ids: ["s1"] }]));
  await sendContactAlerts("slipReminder", "p1");
  expect(rpc).toHaveBeenCalledWith("slip_alert_recipients", { p_slip: "p1" });
  expect(sendMail.mock.calls[0][0]).toMatchObject({ subject: "Reminder: permission slip for Lerato" });
  expect(sendMail.mock.calls[0][0].text).toContain("There is a permission slip waiting for your answer about Lerato in EduFlow.");
});

it("reminds about school fees without saying how much", async () => {
  rpc.mockReturnValueOnce(pages([{ email: "a@x.test", school_name: "Alpha", first_names: ["Lerato"], student_ids: ["s1"] }]));
  await sendContactAlerts("feeReminder", "school-1");
  expect(rpc).toHaveBeenCalledWith("fee_reminder_recipients", { p_school: "school-1" });
  expect(sendMail.mock.calls[0][0]).toMatchObject({ subject: "Reminder: school fees for Lerato" });
  expect(sendMail.mock.calls[0][0].text).toContain("There is a school fee waiting to be paid for Lerato in EduFlow.");
  expect(sendMail.mock.calls[0][0].text).toContain("/parent/children/s1");
});

it("reminds about school fees in Afrikaans too", async () => {
  language.mockResolvedValueOnce("af");
  rpc.mockReturnValueOnce(pages([{ email: "a@x.test", school_name: "Alpha", first_names: ["Lerato"], student_ids: ["s1"] }]));
  await sendContactAlerts("feeReminder", "school-1");
  expect(sendMail.mock.calls[0][0].subject).toBe("Herinnering: skoolgeld vir Lerato");
  expect(sendMail.mock.calls[0][0].text).not.toMatch(/Sign in|school fee/);
});

describe("fee reminders", () => {
  const parent = { school_name: "Alpha", first_names: ["Lerato"], student_ids: ["s1"] };
  const record = { school_id: "school-1", parent_id: "p1" };
  beforeEach(() => rpc.mockReturnValueOnce(pages([{ ...parent, parent_id: "p1", email: "a@x.test" }])));

  it("are recorded before they go out", async () => {
    await sendContactAlerts("feeReminder", "school-1");
    expect(from).toHaveBeenCalledWith("fee_reminder_emails");
    expect(upsert).toHaveBeenCalledWith({ ...record, sent_at: expect.any(String) });
    expect(upsert.mock.invocationCallOrder[0]).toBeLessThan(sendMail.mock.invocationCallOrder[0]);
    expect(match).not.toHaveBeenCalled();
  });

  it("can be sent again when the email failed", async () => {
    sendMail.mockResolvedValueOnce({ ok: false, error: "down" });
    await sendContactAlerts("feeReminder", "school-1");
    expect(match).toHaveBeenCalledWith(record);
  });

  it("can be sent again when undoing the record only works the second time", async () => {
    vi.useFakeTimers();
    sendMail.mockResolvedValueOnce({ ok: false, error: "down" });
    match.mockResolvedValueOnce({ error: { message: "down" } });
    const done = sendContactAlerts("feeReminder", "school-1");
    await vi.runAllTimersAsync();
    await done;
    expect(match).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });

  it("are not sent when they can't be recorded, so nobody gets two", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    upsert.mockResolvedValueOnce({ error: { message: "down" } });
    await sendContactAlerts("feeReminder", "school-1");
    expect(sendMail).not.toHaveBeenCalled();
    log.mockRestore();
  });
});

it("sends a whole school's emails a few a second, past the 1,000-row page", async () => {
  vi.useFakeTimers();
  const parents = Array.from({ length: 1003 }, (_, i) => ({ email: `p${i}@x.test`, school_name: "Alpha", first_names: ["Lerato"], student_ids: ["s1"] }));
  rpc.mockImplementation(() => pages(parents));
  const done = sendContactAlerts("fee", "b1");
  await vi.advanceTimersByTimeAsync(500);
  expect(sendMail).toHaveBeenCalledTimes(5);
  await vi.advanceTimersByTimeAsync(1000);
  expect(sendMail).toHaveBeenCalledTimes(10);
  await vi.runAllTimersAsync();
  await done;
  expect(new Set(sendMail.mock.calls.map(([m]) => m.to)).size).toBe(1003);
  expect(translatorsForEmails).toHaveBeenCalledTimes(1); // not once for each batch, which could use up the time
  vi.useRealTimers();
});

it("hands the rest of a very large school over to a new request, and carries on from there", async () => {
  vi.useFakeTimers();
  const parents = Array.from({ length: 1500 }, (_, i) => ({ email: `p${i}@x.test`, school_name: "Alpha", first_names: ["Lerato"], student_ids: ["s1"] }));
  rpc.mockImplementation(() => pages(parents));
  const first = sendContactAlerts("fee", "b1");
  await vi.runAllTimersAsync();
  await first;
  const sent = sendMail.mock.calls.length;
  expect(sent).toBeLessThan(1500);
  expect(continueAlerts).toHaveBeenCalledExactlyOnceWith({ kind: "fee", id: "b1", from: sent });
  const second = sendContactAlerts("fee", "b1", sent);
  await vi.runAllTimersAsync();
  await second;
  expect(sendMail).toHaveBeenCalledTimes(1500);
  expect(new Set(sendMail.mock.calls.map(([m]) => m.to)).size).toBe(1500);
  expect(continueAlerts).toHaveBeenCalledTimes(1);
  vi.useRealTimers();
});

it("never throws when the lookup fails", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  rpc.mockResolvedValue({ data: null, error: new Error("down") });
  await expect(sendContactAlerts("photo", "a1")).resolves.toBeUndefined();
  expect(sendMail).not.toHaveBeenCalled();
  log.mockRestore();
});
