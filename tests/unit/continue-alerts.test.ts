import { afterEach, beforeEach, expect, it, vi } from "vitest";

const sendContactAlerts = vi.fn();
vi.mock("@/features/messages/send-contact-alerts", () => ({ sendContactAlerts }));
vi.mock("next/server", () => ({ after: (run: () => void) => run() }));
let key = "service-key";
vi.mock("@/lib/env", () => ({
  publicEnv: () => ({ NEXT_PUBLIC_SITE_URL: "https://site.test/" }),
  serverEnv: () => ({ SUPABASE_SERVICE_ROLE_KEY: key }),
}));

const { continueAlerts } = await import("@/features/messages/continue-alerts");
const { POST } = await import("@/app/alerts/continue/route");
const rest = { kind: "fee" as const, id: "6f9619ff-8b86-4d01-b42d-00cf4fc964ff", from: 1200 };

/** What the app sends to itself. */
async function handedOver(): Promise<Request> {
  const fetched = vi.fn<typeof fetch>(async () => new Response(null, { status: 202 }));
  vi.stubGlobal("fetch", fetched);
  await continueAlerts(rest);
  return new Request(...(fetched.mock.calls[0] as [URL, RequestInit]));
}

beforeEach(() => {
  key = "service-key";
  sendContactAlerts.mockReset();
});
afterEach(() => vi.unstubAllGlobals());

it("carries on where the last request stopped", async () => {
  const request = await handedOver();
  expect(request.url).toBe("https://site.test/alerts/continue");
  expect((await POST(request)).status).toBe(202);
  expect(sendContactAlerts).toHaveBeenCalledExactlyOnceWith("fee", rest.id, 1200);
});

it("refuses anyone else", async () => {
  const signature = (await handedOver()).headers.get("x-signature") ?? "";
  const post = (body: string, sign?: string) => POST(new Request("https://site.test/alerts/continue", { method: "POST", body, headers: sign ? { "x-signature": sign } : {} }));
  const statuses = [
    await post(JSON.stringify(rest)),
    await post(JSON.stringify(rest), "x".repeat(64)),
    await post(JSON.stringify({ ...rest, from: 1 }), signature),
    await post(JSON.stringify({ ...rest, kind: "feeReminder" }), signature),
    await post("not json", signature),
  ].map((r) => r.status);
  key = "another-key";
  statuses.push((await post(JSON.stringify(rest), signature)).status);
  expect(statuses).toEqual([403, 403, 403, 403, 403, 403]);
  expect(sendContactAlerts).not.toHaveBeenCalled();
});

it("says so when the hand-over fails", async () => {
  vi.stubGlobal("fetch", async () => new Response(null, { status: 500 }));
  await expect(continueAlerts(rest)).rejects.toThrow("from number 1201: 500");
});
