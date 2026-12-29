import { beforeEach, expect, it, vi } from "vitest";

const SCHOOL = "11111111-1111-4111-8111-111111111111";
const ID = "22222222-2222-4222-8222-222222222222";
const sendContactAlerts = vi.fn();
const rpc = vi.fn();
const inserted = vi.fn();
const arrangement = vi.fn();
const requireActionRole = vi.fn();
vi.mock("next/server", () => ({ after: (job: () => unknown) => job() }));
vi.mock("@/features/messages/send-contact-alerts", () => ({ sendContactAlerts }));
vi.mock("@/lib/auth", () => ({ requireActionRole }));
vi.mock("@/lib/revalidate", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabase: async () => ({ rpc, from: (table: string) =>
      table === "fee_arrangements"
        ? { insert: async (row: object) => arrangement("insert", row), delete: () => ({ eq: async (_column: string, id: string) => arrangement("delete", id) }) }
        : { insert: () => ({ select: () => ({ single: inserted }) }) } }),
}));

const { addFeeEntry, chargeFees, remindFees, setFeeArrangement } = await import("@/features/fees/actions");
const { setHomework } = await import("@/features/homework/actions");
const form = (values: Record<string, string>) => Object.entries(values).reduce((f, [k, v]) => (f.set(k, v), f), new FormData());
const entry = (kind: string) => form({ kind, amount: "100", date: "2027-01-15", description: "", dueDate: "2027-01-31" });

beforeEach(() => {
  vi.clearAllMocks();
  requireActionRole.mockResolvedValue({ id: ID, school_id: SCHOOL });
  arrangement.mockReturnValue({ error: null });
  inserted.mockResolvedValue({ data: { id: "new-id" }, error: null });
});

it("emails parents about the homework just set", async () => {
  expect(await setHomework(ID, null, form({ title: "Maths", details: "", dueDate: "2099-01-20" }))).toMatchObject({ ok: true });
  expect(sendContactAlerts).toHaveBeenCalledWith("homework", "new-id");
});

it("emails about the same batch id it charges", async () => {
  rpc.mockResolvedValue({ data: 3, error: null });
  expect(await chargeFees(null, form({ audience: "school", description: "Term 1", amount: "100", date: "2027-01-15", dueDate: "2027-01-31" }))).toMatchObject({ ok: true });
  expect(sendContactAlerts).toHaveBeenCalledWith("fee", rpc.mock.calls[0][1].p_batch);
  expect(rpc.mock.calls[0][1].p_due).toBe("2027-01-31");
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
  await chargeFees(null, form({ audience: "school", description: "Term 1", amount: "100", date: "2027-01-15", dueDate: "2027-01-31" }));
  await setHomework(ID, null, form({ title: "Maths", details: "", dueDate: "2099-01-20" }));
  expect(sendContactAlerts).not.toHaveBeenCalled();
});

it("reminds parents of the administrator's own school, or passes on why not", async () => {
  rpc.mockResolvedValueOnce({ data: 4, error: null });
  expect(await remindFees()).toEqual({ ok: true, data: 4 });
  expect(sendContactAlerts).toHaveBeenCalledWith("feeReminder", SCHOOL);
  sendContactAlerts.mockClear();
  rpc.mockResolvedValueOnce({ data: null, error: { code: "P0001", message: "A reminder was already sent in the last 7 days." } });
  expect(await remindFees()).toMatchObject({ ok: false, error: "A reminder was already sent in the last 7 days." });
  expect(sendContactAlerts).not.toHaveBeenCalled();
});

it("notes and ends a payment arrangement", async () => {
  expect(await setFeeArrangement(ID, true)).toMatchObject({ ok: true });
  expect(arrangement).toHaveBeenLastCalledWith("insert", { school_id: SCHOOL, student_id: ID, created_by: ID });
  arrangement.mockReturnValueOnce({ error: { code: "23505" } });
  expect(await setFeeArrangement(ID, true)).toMatchObject({ ok: true }); // someone else just noted it
  expect(await setFeeArrangement(ID, false)).toMatchObject({ ok: true });
  expect(arrangement).toHaveBeenLastCalledWith("delete", ID);
  arrangement.mockClear();
  expect(await setFeeArrangement("nope", true)).toMatchObject({ ok: false });
  expect(arrangement).not.toHaveBeenCalled();
});

it("lets only administrators remind parents or note an arrangement", async () => {
  requireActionRole.mockResolvedValue({ ok: false, error: "no" });
  expect(await remindFees()).toMatchObject({ ok: false });
  expect(await setFeeArrangement(ID, true)).toMatchObject({ ok: false });
  expect(requireActionRole.mock.calls).toEqual([["admin"], ["admin"]]);
  expect([rpc, arrangement, sendContactAlerts].every((f) => f.mock.calls.length === 0)).toBe(true);
});
