import { beforeEach, expect, it, vi } from "vitest";

const SCHOOL = "11111111-1111-4111-8111-111111111111";
const ID = "22222222-2222-4222-8222-222222222222";
const sendContactAlerts = vi.fn();
const rpc = vi.fn();
const inserted = vi.fn();
vi.mock("next/server", () => ({ after: (job: () => unknown) => job() }));
vi.mock("@/features/messages/send-contact-alerts", () => ({ sendContactAlerts }));
vi.mock("@/lib/auth", () => ({ requireActionRole: async () => ({ id: ID, school_id: SCHOOL }) }));
vi.mock("@/lib/revalidate", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabase: async () => ({ rpc, from: () => ({ insert: () => ({ select: () => ({ single: inserted }) }) }) }),
}));

const { addFeeEntry, chargeFees } = await import("@/features/fees/actions");
const { setHomework } = await import("@/features/homework/actions");
const form = (values: Record<string, string>) => Object.entries(values).reduce((f, [k, v]) => (f.set(k, v), f), new FormData());
const entry = (kind: string) => form({ kind, amount: "100", date: "2027-01-15", description: "" });

beforeEach(() => {
  vi.clearAllMocks();
  inserted.mockResolvedValue({ data: { id: "new-id" }, error: null });
});

it("emails parents about the homework just set", async () => {
  expect(await setHomework(ID, null, form({ title: "Maths", details: "", dueDate: "2099-01-20" }))).toMatchObject({ ok: true });
  expect(sendContactAlerts).toHaveBeenCalledWith("homework", "new-id");
});

it("emails about the same batch id it charges", async () => {
  rpc.mockResolvedValue({ data: 3, error: null });
  expect(await chargeFees(null, form({ audience: "school", description: "Term 1", amount: "100", date: "2027-01-15" }))).toMatchObject({ ok: true });
  expect(sendContactAlerts).toHaveBeenCalledWith("fee", rpc.mock.calls[0][1].p_batch);
  expect(rpc.mock.calls[0][1].p_batch).toMatch(/^[0-9a-f-]{36}$/);
});

it("emails about a charge to one learner, but not a payment", async () => {
  expect(await addFeeEntry(ID, null, entry("payment"))).toMatchObject({ ok: true });
  expect(sendContactAlerts).not.toHaveBeenCalled();
  expect(await addFeeEntry(ID, null, entry("charge"))).toMatchObject({ ok: true });
  expect(sendContactAlerts).toHaveBeenCalledWith("fee", "new-id");
});

it("emails nobody when saving fails", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  rpc.mockResolvedValue({ data: null, error: { code: "42501", message: "no" } });
  inserted.mockResolvedValue({ data: null, error: { code: "42501", message: "no" } });
  await chargeFees(null, form({ audience: "school", description: "Term 1", amount: "100", date: "2027-01-15" }));
  await setHomework(ID, null, form({ title: "Maths", details: "", dueDate: "2099-01-20" }));
  expect(sendContactAlerts).not.toHaveBeenCalled();
});
