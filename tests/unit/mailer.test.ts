import { afterEach, describe, expect, it, vi } from "vitest";
import { sendMail } from "@/lib/mailer";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const msg = { to: "parent@stjude.test", subject: "New update about Lerato", text: "t", html: "<p>t</p>" };

describe("sendMail", () => {
  it("skips with a warning when SMTP_URL is not set, without loading a transport", async () => {
    vi.stubEnv("SMTP_URL", "");
    vi.stubEnv("MAIL_FROM", "EduFlow <no-reply@eduflow.test>");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const load = vi.fn();
    expect(await sendMail(msg, load)).toEqual({ ok: false, skipped: true });
    expect(load).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalled();
  });

  it("sends through the SMTP transport from MAIL_FROM", async () => {
    vi.stubEnv("SMTP_URL", "smtp://localhost:54325");
    vi.stubEnv("MAIL_FROM", "EduFlow <no-reply@eduflow.test>");
    const sendMailMock = vi.fn().mockResolvedValue({ messageId: "1" });
    const load = vi.fn().mockResolvedValue({ sendMail: sendMailMock });
    expect(await sendMail(msg, load)).toEqual({ ok: true });
    expect(load).toHaveBeenCalledWith("smtp://localhost:54325");
    expect(sendMailMock).toHaveBeenCalledWith({ from: "EduFlow <no-reply@eduflow.test>", ...msg });
  });

  it("tries once more when the mail server refuses for now, but not after any other failure", async () => {
    vi.useFakeTimers();
    vi.stubEnv("SMTP_URL", "smtp://localhost:54325");
    vi.stubEnv("MAIL_FROM", "EduFlow <no-reply@eduflow.test>");
    vi.spyOn(console, "error").mockImplementation(() => {});
    const busy = Object.assign(new Error("too many"), { responseCode: 450 });
    const send = vi.fn().mockRejectedValueOnce(busy).mockResolvedValue({});
    const result = sendMail(msg, async () => ({ sendMail: send }));
    await vi.runAllTimersAsync();
    expect(await result).toEqual({ ok: true });
    expect(send).toHaveBeenCalledTimes(2);
    const refused = vi.fn().mockRejectedValue(Object.assign(new Error("no such address"), { responseCode: 550 }));
    expect(await sendMail(msg, async () => ({ sendMail: refused }))).toEqual({ ok: false, error: "no such address" });
    expect(refused).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it("reports a failure instead of throwing", async () => {
    vi.stubEnv("SMTP_URL", "smtp://localhost:54325");
    vi.stubEnv("MAIL_FROM", "EduFlow <no-reply@eduflow.test>");
    vi.spyOn(console, "error").mockImplementation(() => {});
    const load = vi.fn().mockResolvedValue({ sendMail: vi.fn().mockRejectedValue(new Error("connection refused")) });
    expect(await sendMail(msg, load)).toEqual({ ok: false, error: "connection refused" });
  });
});
