import { expect, it, vi } from "vitest";

const upsert = vi.fn<(row: { created_at?: string }) => Promise<{ error: null }>>(async () => ({ error: null }));
vi.mock("@/lib/auth", () => ({ requireActionRole: async () => ({ id: "u1" }) }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminSupabase: () => ({ from: () => ({ upsert }) }) }));

const { saveSubscription } = await import("@/features/push/actions");

it("makes a device that is turned on again the newest, so it gets alerts", async () => {
  const before = Date.now();
  expect((await saveSubscription({ endpoint: "https://fcm.googleapis.com/x", keys: { p256dh: "k", auth: "a" } })).ok).toBe(true);
  expect(Date.parse(upsert.mock.calls[0][0].created_at ?? "")).toBeGreaterThanOrEqual(before);
});
