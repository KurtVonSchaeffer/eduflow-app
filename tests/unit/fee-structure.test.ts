import { beforeEach, describe, expect, it, vi } from "vitest";
import { feeDatesSchema, feeItemsSchema, monthlyDates } from "@/features/fees/structure-schemas";

const SCHOOL = "11111111-1111-4111-8111-111111111111";
const ID = "22222222-2222-4222-8222-222222222222";
const sendContactAlerts = vi.fn();
const requireActionRole = vi.fn();
const rpc = vi.fn();
const insert = vi.fn();
const changed = vi.fn(); // rows an update or delete reached
vi.mock("next/server", () => ({ after: (job: () => unknown) => job() }));
vi.mock("@/features/messages/send-contact-alerts", () => ({ sendContactAlerts }));
vi.mock("@/lib/auth", () => ({ requireActionRole }));
vi.mock("@/lib/revalidate", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/server", () => {
  const filter = { eq: () => filter, select: async () => changed() };
  return { createServerSupabase: async () => ({ rpc, from: () => ({ insert, update: () => filter, delete: () => filter }) }) };
});

const { addFeeItems, chargeFeeStructure, removeFeeItem, saveFeeDates } = await import("@/features/fees/structure-actions");
const form = (values: Record<string, string>) => Object.entries(values).reduce((f, [k, v]) => (f.set(k, v), f), new FormData());
const errorsOf = (result: { success: boolean; error?: { issues: { path: PropertyKey[] }[] } }) => result.error?.issues.map((i) => i.path.join("."));

beforeEach(() => {
  vi.clearAllMocks();
  requireActionRole.mockResolvedValue({ id: ID, school_id: SCHOOL });
  insert.mockResolvedValue({ error: null });
  changed.mockReturnValue({ data: [{ id: ID }], error: null });
});

describe("due dates", () => {
  it("are the same day each month, or the month's last day", () => {
    expect(monthlyDates("2027-01-31", 4)).toEqual(["2027-01-31", "2027-02-28", "2027-03-31", "2027-04-30"]);
  });
  it("are once, each term or each month", () => {
    const terms = { date1: "2027-01-20", date2: "2027-04-14", date3: "2027-07-21", date4: "2027-10-13" };
    expect(feeDatesSchema.parse({ year: "2027", schedule: "term", ...terms })).toEqual({ year: 2027, dueDates: Object.values(terms) });
    expect(feeDatesSchema.parse({ year: "2027", schedule: "once", date1: "2027-02-01" }).dueDates).toEqual(["2027-02-01"]);
    expect(feeDatesSchema.parse({ year: "2027", schedule: "month", date1: "2027-02-01", payments: "10" }).dueDates).toHaveLength(10);
  });
  it.each([
    [{ schedule: "once", date1: "" }, "date1"],
    [{ schedule: "once", date1: "2026-12-31" }, "date1"],
    [{ schedule: "term", date1: "2027-01-20", date2: "2027-01-20", date3: "2027-07-21", date4: "2027-10-13" }, "date2"],
    [{ schedule: "month", date1: "2027-04-01", payments: "10" }, "payments"],
    [{ schedule: "month", date1: "2027-04-01", payments: "99" }, "payments"],
  ])("refuses %o", (values, field) => expect(errorsOf(feeDatesSchema.safeParse({ year: "2027", ...values }))).toEqual([field]));
});

describe("a fee for the year", () => {
  const fee = { description: "School fees", who: "grades", paid: "parts" };
  it("has an amount for each grade that isn't blank", () => {
    expect(feeItemsSchema.parse({ ...fee, "grade-0": "18 000", "grade-1": "", "grade-4": "R24000" })).toEqual({
      description: "School fees", inParts: true, items: [{ grade: 0, amountCents: 1_800_000 }, { grade: 4, amountCents: 2_400_000 }],
    });
  });
  it("or one amount for the whole school", () => {
    expect(feeItemsSchema.parse({ ...fee, who: "school", paid: "once", amount: "500", "grade-4": "9" })).toMatchObject({ inParts: false, items: [{ grade: null, amountCents: 50_000 }] });
  });
  it.each([
    [{}, "who"],
    [{ "grade-4": "lots" }, "grade-4"],
    [{ who: "school" }, "amount"],
    [{ who: "school", amount: "0.50" }, "amount"],
    [{ who: "school", amount: "5", description: " " }, "description"],
  ])("refuses %o", (values, field) => expect(errorsOf(feeItemsSchema.safeParse({ ...fee, ...values }))).toEqual([field]));
});

describe("actions", () => {
  const dates = () => form({ year: "2027", schedule: "once", date1: "2027-02-01" });

  it("saves the dates, or changes them until something is charged", async () => {
    expect(await saveFeeDates(null, dates())).toMatchObject({ ok: true });
    expect(insert).toHaveBeenCalledWith({ school_id: SCHOOL, year: 2027, due_dates: ["2027-02-01"], created_by: ID });
    expect(changed).not.toHaveBeenCalled();
    insert.mockResolvedValue({ error: { code: "23505" } });
    expect(await saveFeeDates(null, dates())).toMatchObject({ ok: true });
    changed.mockReturnValue({ data: [], error: null });
    expect(await saveFeeDates(null, dates())).toMatchObject({ ok: false, error: expect.stringContaining("already been charged") });
    expect(await removeFeeItem(ID)).toMatchObject({ ok: false, error: expect.stringContaining("already been charged") });
  });

  it("adds a fee to the administrator's own school", async () => {
    expect(await addFeeItems(ID, null, form({ description: "Camp", who: "school", paid: "once", amount: "500" }))).toMatchObject({ ok: true });
    expect(insert).toHaveBeenCalledWith([{ school_id: SCHOOL, structure_id: ID, description: "Camp", grade: null, amount_cents: 50_000, in_parts: false, created_by: ID }]);
  });

  it("charges everyone and emails parents once, about that charge", async () => {
    rpc.mockResolvedValueOnce({ data: 120, error: null });
    expect(await chargeFeeStructure(ID, 60_000)).toEqual({ ok: true, data: 120 });
    expect(rpc).toHaveBeenCalledWith("charge_fee_structure", { p_structure: ID, p_run: expect.stringMatching(/^[0-9a-f-]{36}$/), p_total: 60_000 });
    expect(sendContactAlerts.mock.calls).toEqual([["fee", rpc.mock.calls[0][1].p_run]]);
    sendContactAlerts.mockClear();
    rpc.mockResolvedValueOnce({ data: null, error: { code: "P0001", message: "There is nobody left to charge." } });
    expect(await chargeFeeStructure(ID, 60_000)).toMatchObject({ ok: false, error: "There is nobody left to charge." });
    expect(sendContactAlerts).not.toHaveBeenCalled();
  });

  it("is for administrators only", async () => {
    requireActionRole.mockResolvedValue({ ok: false, error: "no" });
    const results = [
      await saveFeeDates(null, dates()),
      await addFeeItems(ID, null, form({ description: "Camp", who: "school", paid: "once", amount: "500" })),
      await removeFeeItem(ID),
      await chargeFeeStructure(ID, 60_000),
    ];
    expect(results.every((r) => !r.ok)).toBe(true);
    expect(requireActionRole.mock.calls).toEqual([["admin"], ["admin"], ["admin"], ["admin"]]);
    expect([insert, changed, rpc, sendContactAlerts].every((f) => f.mock.calls.length === 0)).toBe(true);
  });
});
