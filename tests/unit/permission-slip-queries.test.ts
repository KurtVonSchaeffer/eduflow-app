import { beforeEach, expect, it, vi } from "vitest";

const SLIP = "22222222-2222-4222-8222-222222222222";
const or = vi.fn();
const maybeSingle = vi.fn();
const rpc = vi.fn(() => ({ range: async () => ({ data: [], error: null }) }));
const query = { select: () => query, eq: () => query, or: (filter: string) => (or(filter), query), maybeSingle };
vi.mock("@/lib/supabase/server", () => ({ createServerSupabase: async () => ({ rpc, from: () => query }) }));

const { getSlip } = await import("@/features/permission-slips/queries");

beforeEach(() => vi.clearAllMocks());

it("opens a slip under a class only when it concerns that class", async () => {
  maybeSingle.mockResolvedValue({ data: null, error: null });
  expect(await getSlip(SLIP, { id: "class-a", grade: 0 })).toBeNull();
  expect(or).toHaveBeenCalledWith("audience.eq.school,class_id.eq.class-a,grade.eq.0");
  expect(rpc).not.toHaveBeenCalled();
});

it("leaves grade slips out for a class without a grade", async () => {
  maybeSingle.mockResolvedValue({ data: null, error: null });
  await getSlip(SLIP, { id: "class-a", grade: null });
  expect(or).toHaveBeenCalledWith("audience.eq.school,class_id.eq.class-a");
});

it("gives admins any slip, with the whole school's answers", async () => {
  maybeSingle.mockResolvedValue({ data: { id: SLIP, title: "Zoo", audience: "school", grade: null, classes: null }, error: null });
  expect(await getSlip(SLIP)).toMatchObject({ slip: { title: "Zoo", forWhom: "Whole school" }, learners: [] });
  expect(or).not.toHaveBeenCalled();
  expect(rpc).toHaveBeenCalledWith("slip_roster", { p_slip: SLIP });
});
