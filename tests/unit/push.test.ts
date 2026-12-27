import { beforeEach, describe, expect, it, vi } from "vitest";
import { subscriptionSchema } from "@/features/push/schemas";

const sendMail = vi.fn(async () => ({ ok: true as const }));
const sendNotification = vi.fn();
const keys = vi.fn();
const devices = vi.fn();
const removed = vi.fn();
vi.mock("web-push", () => ({ sendNotification }));
vi.mock("@/lib/mailer", () => ({ sendMail }));
vi.mock("@/lib/env", () => ({ pushEnv: keys, publicEnv: () => ({ NEXT_PUBLIC_SITE_URL: "https://site.test" }) }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminSupabase: () => ({
    from: () => ({
      select: () => ({ eq: (_c: string, email: string) => ({ order: () => ({ limit: () => devices(email) }) }) }),
      delete: () => ({ eq: (_c: string, id: string) => removed(id) }),
    }),
  }),
}));

const { sendAlert } = await import("@/features/push/send-alert");
const mail = { to: "a@x.test", subject: "New homework for Lerato", text: "t", html: "h" };
const device = { id: "d1", endpoint: "https://fcm.googleapis.com/x", p256dh: "k", auth: "a" };

beforeEach(() => {
  vi.clearAllMocks();
  keys.mockReturnValue({ publicKey: "pub", privateKey: "priv" });
  devices.mockResolvedValue({ data: [device], error: null });
});

describe("sendAlert", () => {
  it("sends the email, and its subject to the person's device", async () => {
    expect(await sendAlert(mail, "https://site.test/parent")).toEqual({ ok: true });
    expect(sendMail).toHaveBeenCalledWith(mail);
    expect(devices).toHaveBeenCalledWith("a@x.test");
    expect(sendNotification.mock.calls[0][0]).toEqual({ endpoint: device.endpoint, keys: { p256dh: "k", auth: "a" } });
    expect(JSON.parse(sendNotification.mock.calls[0][1])).toEqual({ body: mail.subject, url: "https://site.test/parent" });
  });

  it("sends only the email when notifications are not set up", async () => {
    keys.mockReturnValue(null);
    expect(await sendAlert(mail, "https://site.test/parent")).toEqual({ ok: true });
    expect(devices).not.toHaveBeenCalled();
  });

  it("forgets a device that no longer accepts notifications", async () => {
    sendNotification.mockRejectedValueOnce({ statusCode: 410 });
    await sendAlert(mail, "https://site.test/parent");
    expect(removed).toHaveBeenCalledWith("d1");
  });

  it("still reports the email as sent when notifications fail", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    sendNotification.mockRejectedValueOnce({ statusCode: 500 });
    expect(await sendAlert(mail, "https://site.test/parent")).toEqual({ ok: true });
    devices.mockResolvedValue({ data: null, error: new Error("down") });
    expect(await sendAlert(mail, "https://site.test/parent")).toEqual({ ok: true });
    expect(removed).not.toHaveBeenCalled();
    log.mockRestore();
  });
});

describe("subscriptionSchema", () => {
  const ok = (endpoint: string) => subscriptionSchema.safeParse({ endpoint, keys: { p256dh: "k", auth: "a" } }).success;

  it.each(["https://fcm.googleapis.com/fcm/send/a", "https://web.push.apple.com/a", "https://updates.push.services.mozilla.com/a", "https://wns2-am3p.notify.windows.com/w/?token=a"])(
    "accepts %s",
    (url) => expect(ok(url)).toBe(true),
  );
  it.each(["http://fcm.googleapis.com/a", "https://localhost/a", "https://fcm.googleapis.com.evil.test/a", "https://fcm.googleapis.com@evil.test/a", "https://fcm.googleapis.com:8080/a", "https://evilpush.apple.com/a"])(
    "refuses %s",
    (url) => expect(ok(url)).toBe(false),
  );
});
