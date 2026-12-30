import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { translatorIn } from "@/lib/i18n";

type Claimed = { guardian_id: string; email: string };
const sendMail = vi.fn();
const rpc = vi.fn();
const updates: { guardian: string; status: string }[] = [];

vi.mock("@/lib/mailer", () => ({ sendMail: (...a: unknown[]) => sendMail(...a) }));
vi.mock("@/lib/env", () => ({ pushEnv: () => null, publicEnv: () => ({ NEXT_PUBLIC_SITE_URL: "https://app.example/" }) }));
vi.mock("@/lib/i18n/server", () => ({ translatorForEmail: async (email: string) => translatorIn(email === "p1@x.test" ? "af" : "en") }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminSupabase: () => ({
    rpc,
    from: (table: string) =>
      table === "announcements"
        ? { select: () => ({ eq: () => ({ single: async () => ({ data: { title: "News", schools: { name: "Alpha" } }, error: null }) }) }) }
        : {
            update: (row: { status: string }) => ({
              eq: () => ({
                eq: async (_column: string, guardian: string) => {
                  updates.push({ guardian, status: row.status });
                  return { error: null };
                },
              }),
            }),
          },
  }),
}));

const { sendAnnouncementEmails, SEND_BATCH, SEND_BUDGET_MS } = await import("@/features/announcements/send-announcement-emails");

const people = (n: number): Claimed[] => Array.from({ length: n }, (_, i) => ({ guardian_id: `g${i}`, email: `p${i}@x.test` }));

/** claim_announcement_emails over a fixed list of parents. */
function queueOf(list: Claimed[]) {
  const left = [...list];
  rpc.mockImplementation(async (_name: string, args: { p_limit: number }) => ({ data: left.splice(0, args.p_limit), error: null }));
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, "error").mockImplementation(() => {});
  sendMail.mockReset().mockResolvedValue({ ok: true });
  rpc.mockReset();
  updates.length = 0;
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("sendAnnouncementEmails", () => {
  it("emails every queued parent and records each as sent", async () => {
    queueOf(people(12));
    const run = sendAnnouncementEmails("a1");
    await vi.runAllTimersAsync();
    await run;
    expect(sendMail).toHaveBeenCalledTimes(12);
    expect(updates.filter((u) => u.status === "sent")).toHaveLength(12);
  });

  it("writes to each parent in their own language", async () => {
    queueOf(people(2));
    const run = sendAnnouncementEmails("a1");
    await vi.runAllTimersAsync();
    await run;
    expect(sendMail.mock.calls.map(([m]) => m.subject)).toEqual(["New announcement: News", "Nuwe aankondiging: News"]);
  });

  it("sends at most one batch a second", async () => {
    queueOf(people(SEND_BATCH * 3));
    const run = sendAnnouncementEmails("a1");
    await vi.advanceTimersByTimeAsync(900);
    expect(sendMail).toHaveBeenCalledTimes(SEND_BATCH);
    await vi.advanceTimersByTimeAsync(200);
    expect(sendMail).toHaveBeenCalledTimes(SEND_BATCH * 2);
    await vi.runAllTimersAsync();
    await run;
  });

  it("records a failure and carries on with the rest", async () => {
    queueOf(people(3));
    sendMail.mockResolvedValueOnce({ ok: false, error: "rate limited" });
    const run = sendAnnouncementEmails("a1");
    await vi.runAllTimersAsync();
    await run;
    expect(updates).toEqual([
      { guardian: "g0", status: "failed" },
      { guardian: "g1", status: "sent" },
      { guardian: "g2", status: "sent" },
    ]);
  });

  it("stops claiming when the time budget is used up", async () => {
    rpc.mockImplementation(async () => ({ data: people(1), error: null })); // never runs dry
    const run = sendAnnouncementEmails("a1");
    await vi.advanceTimersByTimeAsync(SEND_BUDGET_MS + 2000);
    await run;
    const sent = sendMail.mock.calls.length;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(sendMail).toHaveBeenCalledTimes(sent);
  });

  it("never throws when the queue cannot be read", async () => {
    rpc.mockResolvedValue({ data: null, error: new Error("down") });
    await expect(sendAnnouncementEmails("a1")).resolves.toBeUndefined();
    expect(sendMail).not.toHaveBeenCalled();
  });
});
