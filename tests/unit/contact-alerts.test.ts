import { beforeEach, expect, it, vi } from "vitest";

const sendMail = vi.fn<(message: { to: string; subject: string; text: string; html: string }) => Promise<{ ok: true }>>(async () => ({ ok: true }));
const rpc = vi.fn();
vi.mock("@/lib/mailer", () => ({ sendMail }));
vi.mock("@/lib/env", () => ({ mailEnv: () => ({ smtpUrl: "smtp://x", from: "x" }), publicEnv: () => ({ NEXT_PUBLIC_SITE_URL: "https://site.test/" }) }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminSupabase: () => ({ rpc }) }));

const { sendContactAlerts } = await import("@/features/messages/send-contact-alerts");
const row = { email: "a@x.test", school_name: "Alpha", first_name: "Lerato", student_id: "s1", parent_id: "p1" };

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

it("never throws when the lookup fails", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  rpc.mockResolvedValue({ data: null, error: new Error("down") });
  await expect(sendContactAlerts("photo", "a1")).resolves.toBeUndefined();
  expect(sendMail).not.toHaveBeenCalled();
  log.mockRestore();
});
