import { afterEach, describe, expect, it, vi } from "vitest";
import { sendEmail } from "@/lib/email";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("sendEmail", () => {
  it("returns ok:false without env and does not fetch", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    vi.stubEnv("DEMO_NOTIFY_EMAIL", "");
    vi.stubEnv("EMAIL_FROM", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await sendEmail({ to: "a@b.co", subject: "s", text: "t" })).toEqual({ ok: false });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("posts to Resend with bearer key", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test_123");
    vi.stubEnv("DEMO_NOTIFY_EMAIL", "owner@eduflow.co.za");
    vi.stubEnv("EMAIL_FROM", "EduFlow <no-reply@eduflow.co.za>");
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetchMock);
    expect(await sendEmail({ to: "owner@eduflow.co.za", subject: "New demo request: Hillview", text: "body" })).toEqual({ ok: true });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.resend.com/emails");
    expect(init.headers.Authorization).toBe("Bearer re_test_123");
    expect(init.signal).toBeInstanceOf(AbortSignal); // never hang the visitor's request on the email provider
    expect(JSON.parse(init.body)).toMatchObject({ to: "owner@eduflow.co.za", subject: "New demo request: Hillview", from: "EduFlow <no-reply@eduflow.co.za>" });
  });

  it("reports failure when Resend rejects", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test_123");
    vi.stubEnv("DEMO_NOTIFY_EMAIL", "owner@eduflow.co.za");
    vi.stubEnv("EMAIL_FROM", "no-reply@eduflow.co.za");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 422, text: async () => "bad" }));
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await sendEmail({ to: "x@y.co", subject: "s", text: "t" })).toEqual({ ok: false });
  });
});
