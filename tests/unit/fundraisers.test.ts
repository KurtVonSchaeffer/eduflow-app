import { beforeEach, describe, expect, it, vi } from "vitest";

const SCHOOL = "11111111-1111-4111-8111-111111111111";
const ID = "22222222-2222-4222-8222-222222222222";
const CLASS = "33333333-3333-4333-8333-333333333333";
const LEARNER = "44444444-4444-4444-8444-444444444444";
const rpc = vi.fn();
const insert = vi.fn();
const requireActionRole = vi.fn();
vi.mock("@/lib/auth", () => ({ requireActionRole }));
vi.mock("@/lib/revalidate", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createServerSupabase: async () => ({ rpc, from: () => ({ insert }) }) }));

const { addFundraiser, removeFundraiser, saveAmounts } = await import("@/features/fundraisers/actions");
const { broughtSchema, fundraiserSchema } = await import("@/features/fundraisers/schemas");
const form = (values: Record<string, string>) => Object.entries(values).reduce((f, [k, v]) => (f.set(k, v), f), new FormData());
const valid = { name: " Fun run ", goal: "R 5 000", lastDay: "2099-03-12", howToPay: "Cash\r\nor EFT " };

beforeEach(() => {
  vi.clearAllMocks();
  requireActionRole.mockResolvedValue({ id: ID, school_id: SCHOOL });
  rpc.mockResolvedValue({ error: null });
  insert.mockResolvedValue({ error: null });
});

describe("fundraiserSchema", () => {
  const schema = fundraiserSchema("2027-03-01");
  it("trims and converts", () => expect(schema.parse(valid)).toEqual({ name: "Fun run", goal: 500000, lastDay: "2099-03-12", howToPay: "Cash\nor EFT" }));
  it("accepts today as the last day", () => expect(schema.safeParse({ ...valid, lastDay: "2027-03-01" }).success).toBe(true));
  it.each([{ name: " " }, { goal: "0" }, { goal: "lots" }, { lastDay: "2027-02-28" }, { lastDay: "2099-02-30" }, { lastDay: "" }, { howToPay: " " }, { howToPay: "x".repeat(501) }])("refuses %j", (change) =>
    expect(schema.safeParse({ ...valid, ...change }).success).toBe(false),
  );
});

describe("broughtSchema", () => {
  it.each([["", null], [" ", null], ["0", null], ["0.00", null], ["50", 5000], ["50,5", 5050], ["R 1 200.50", 120050]])("reads %j", (typed, cents) => expect(broughtSchema.parse(typed)).toBe(cents));
  it.each(["-5", "5o", "1.234", "2000000"])("refuses %j", (typed) => expect(broughtSchema.safeParse(typed).success).toBe(false));
});

describe("actions", () => {
  it("adds a fundraiser to the admin's own school", async () => {
    expect(await addFundraiser(null, form(valid))).toEqual({ ok: true, data: null });
    expect(requireActionRole).toHaveBeenCalledWith("admin");
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ school_id: SCHOOL, goal_cents: 500000, created_by: ID }));
  });

  it("saves a class's amounts, with a blank as nothing", async () => {
    expect(await saveAmounts(ID, CLASS, null, form({ [`amount-${LEARNER}`]: "50", [`amount-${ID}`]: "" }))).toEqual({ ok: true, data: null });
    expect(requireActionRole).toHaveBeenCalledWith("teacher");
    expect(rpc).toHaveBeenCalledWith("save_fundraiser_amounts", {
      p_fundraiser: ID,
      p_class: CLASS,
      p_rows: [{ student_id: LEARNER, amount_cents: 5000 }, { student_id: ID, amount_cents: null }],
    });
  });

  it("names the amount it can't read and saves nothing", async () => {
    expect(await saveAmounts(ID, CLASS, null, form({ [`amount-${LEARNER}`]: "5o" }))).toMatchObject({ ok: false, error: expect.stringContaining('"5o"') });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("does nothing for someone without the role", async () => {
    requireActionRole.mockResolvedValue({ ok: false, error: "no" });
    expect(await addFundraiser(null, form(valid))).toMatchObject({ ok: false });
    expect(await saveAmounts(ID, CLASS, null, form({}))).toMatchObject({ ok: false });
    expect(await removeFundraiser(ID)).toMatchObject({ ok: false });
    expect(insert).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });
});
