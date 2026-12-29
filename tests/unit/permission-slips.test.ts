import { beforeEach, describe, expect, it, vi } from "vitest";

const SCHOOL = "11111111-1111-4111-8111-111111111111";
const ID = "22222222-2222-4222-8222-222222222222";
const CLASS = "33333333-3333-4333-8333-333333333333";
const LEARNER = "44444444-4444-4444-8444-444444444444";
const rpc = vi.fn();
const insert = vi.fn();
const removed = vi.fn();
const redirect = vi.fn();
const sendContactAlerts = vi.fn();
const requireActionRole = vi.fn();
vi.mock("next/navigation", () => ({ redirect }));
vi.mock("next/server", () => ({ after: (run: () => unknown) => run() }));
vi.mock("@/features/messages/send-contact-alerts", () => ({ sendContactAlerts }));
vi.mock("@/lib/auth", () => ({ requireActionRole }));
vi.mock("@/lib/revalidate", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabase: async () => ({
    rpc,
    from: () => ({
      insert: (row: unknown) => ({ select: () => ({ single: () => insert(row) }) }),
      delete: () => ({ eq: () => ({ select: removed }) }),
    }),
  }),
}));

const { addSlip, answerSlip, remindSlip, removeSlip } = await import("@/features/permission-slips/actions");
const { slipSchema } = await import("@/features/permission-slips/schemas");
const form = (values: Record<string, string>) => Object.entries(values).reduce((f, [k, v]) => (f.set(k, v), f), new FormData());
const valid = { title: " Zoo ", details: "By bus\r\nBring lunch ", onDate: "2099-03-12", answerBy: "2099-03-10", audience: "class", classId: CLASS };

beforeEach(() => {
  vi.clearAllMocks();
  requireActionRole.mockResolvedValue({ id: ID, school_id: SCHOOL, role: "teacher" });
  rpc.mockResolvedValue({ error: null });
  insert.mockResolvedValue({ data: { id: ID }, error: null });
});

describe("slipSchema", () => {
  const schema = slipSchema("2099-03-01");
  it("trims, and keeps only the chosen audience's target", () => {
    expect(schema.parse({ ...valid, grade: "4" })).toEqual({ title: "Zoo", details: "By bus\nBring lunch", onDate: "2099-03-12", answerBy: "2099-03-10", audience: "class", grade: null, classId: CLASS });
    expect(schema.parse({ ...valid, audience: "school" })).toMatchObject({ grade: null, classId: null });
    expect(schema.parse({ ...valid, audience: "grade", grade: "0" })).toMatchObject({ grade: 0, classId: null });
  });
  it("accepts answers until the day itself", () => expect(schema.safeParse({ ...valid, answerBy: "2099-03-12" }).success).toBe(true));
  it.each([{ title: " " }, { details: " " }, { details: "x".repeat(2001) }, { onDate: "" }, { onDate: "2099-02-30" }, { answerBy: "2099-02-28" }, { answerBy: "2099-03-13" }, { classId: "" }, { audience: "grade" }, { audience: "all" }])(
    "refuses %j",
    (change) => expect(schema.safeParse({ ...valid, ...change }).success).toBe(false),
  );
});

describe("actions", () => {
  it("saves a slip for the sender's own school and tells the parents", async () => {
    expect(await addSlip(null, form({ ...valid, school_id: "other" }))).toEqual({ ok: true, data: null });
    expect(requireActionRole).toHaveBeenCalledWith("admin", "teacher");
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ school_id: SCHOOL, class_id: CLASS, created_by: ID }));
    expect(sendContactAlerts).toHaveBeenCalledWith("slip", ID);
  });

  it("tells nobody when the database refuses it", async () => {
    insert.mockResolvedValue({ data: null, error: { code: "42501", message: "rls" } });
    expect(await addSlip(null, form(valid))).toMatchObject({ ok: false });
    expect(sendContactAlerts).not.toHaveBeenCalled();
  });

  it("reminds parents and says how many, or passes on why not", async () => {
    rpc.mockResolvedValueOnce({ data: 3, error: null });
    expect(await remindSlip(ID)).toEqual({ ok: true, data: 3 });
    expect(rpc).toHaveBeenCalledWith("remind_slip", { p_slip: ID });
    expect(sendContactAlerts).toHaveBeenCalledWith("slipReminder", ID);
    sendContactAlerts.mockClear();
    rpc.mockResolvedValueOnce({ data: null, error: { code: "P0001", message: "Parents were already emailed today." } });
    expect(await remindSlip(ID)).toMatchObject({ ok: false, error: "Parents were already emailed today." });
    expect(sendContactAlerts).not.toHaveBeenCalled();
  });

  it("saves a parent's answer", async () => {
    expect(await answerSlip(ID, LEARNER, false)).toEqual({ ok: true, data: null });
    expect(requireActionRole).toHaveBeenCalledWith("parent");
    expect(rpc).toHaveBeenCalledWith("answer_slip", { p_slip: ID, p_student: LEARNER, p_allowed: false });
  });

  it("refuses an answer that is not a yes or no", async () => {
    expect(await answerSlip(ID, LEARNER, "yes" as unknown as boolean)).toMatchObject({ ok: false });
    expect(await answerSlip("x", LEARNER, true)).toMatchObject({ ok: false });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("goes back to the list after removing, unless nothing was removed", async () => {
    removed.mockResolvedValueOnce({ data: [], error: null });
    expect(await removeSlip(ID)).toMatchObject({ ok: false });
    expect(redirect).not.toHaveBeenCalled();
    removed.mockResolvedValueOnce({ data: [{ class_id: CLASS }], error: null });
    await removeSlip(ID);
    expect(redirect).toHaveBeenCalledWith(`/teacher/classes/${CLASS}/slips`);
  });

  it("does nothing for someone without the role", async () => {
    requireActionRole.mockResolvedValue({ ok: false, error: "no" });
    expect(await addSlip(null, form(valid))).toMatchObject({ ok: false });
    expect(await answerSlip(ID, LEARNER, true)).toMatchObject({ ok: false });
    expect(await removeSlip(ID)).toMatchObject({ ok: false });
    expect(await remindSlip(ID)).toMatchObject({ ok: false });
    expect([insert, rpc, removed].some((f) => f.mock.calls.length > 0)).toBe(false);
  });
});
