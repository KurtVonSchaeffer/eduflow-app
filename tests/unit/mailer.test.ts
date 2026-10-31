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

  it("reports a failure instead of throwing", async () => {
    vi.stubEnv("SMTP_URL", "smtp://localhost:54325");
    vi.stubEnv("MAIL_FROM", "EduFlow <no-reply@eduflow.test>");
    vi.spyOn(console, "error").mockImplementation(() => {});
    const load = vi.fn().mockResolvedValue({ sendMail: vi.fn().mockRejectedValue(new Error("connection refused")) });
    expect(await sendMail(msg, load)).toEqual({ ok: false, error: "connection refused" });
  });
});
