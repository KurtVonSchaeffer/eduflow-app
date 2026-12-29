import { beforeEach, describe, expect, it, vi } from "vitest";
import { isViewOnly, readOnlyFromSchema, VIEW_ONLY } from "@/features/schools/suspension";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/revalidate", () => ({ revalidatePath: vi.fn() }));
const requireActionRole = vi.fn();
vi.mock("@/lib/auth", () => ({ requireActionRole }));
const update = vi.fn();
const changed = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabase: async () => ({ from: () => ({ update: (v: object) => (update(v), { eq: () => ({ select: changed }) }) }) }),
}));
const single = vi.fn();
vi.mock("@/lib/supabase/admin", () => ({ createAdminSupabase: () => ({ from: () => ({ select: () => ({ eq: () => ({ single }) }) }) }) }));
const { setReadOnlyFrom } = await import("@/features/schools/actions");
const { viewOnlyFailure } = await import("@/features/schools/view-only");

const SCHOOL = "00000000-0000-4000-8000-000000000010";

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ now: new Date("2026-12-29T22:30:00Z"), toFake: ["Date"] }); // already the 30th at the school
  requireActionRole.mockResolvedValue({ id: "boss", role: "super_admin" });
  changed.mockResolvedValue({ data: [{ id: SCHOOL }], error: null });
  return () => vi.useRealTimers();
});

describe("when a school is view-only", () => {
  it("is from the chosen day on, never while no day is set", () => {
    expect(isViewOnly(null, "2026-12-30")).toBe(false);
    expect(isViewOnly("2026-12-31", "2026-12-30")).toBe(false);
    expect(isViewOnly("2026-12-30", "2026-12-30")).toBe(true);
    expect(isViewOnly("2026-12-01", "2026-12-30")).toBe(true);
  });

  it("accepts only a real day that is not in the past", () => {
    const schema = readOnlyFromSchema("2026-12-30");
    expect(schema.safeParse("2026-12-30").success).toBe(true);
    for (const bad of ["2026-12-29", "2027-02-30", "", "soon"]) expect(schema.safeParse(bad).success).toBe(false);
  });
});

describe("suspending and restoring", () => {
  it("saves the day, or clears it", async () => {
    expect(await setReadOnlyFrom(SCHOOL, "2027-01-12")).toEqual({ ok: true, data: null });
    expect(await setReadOnlyFrom(SCHOOL, null)).toEqual({ ok: true, data: null });
    expect(update.mock.calls).toEqual([[{ read_only_from: "2027-01-12" }], [{ read_only_from: null }]]);
  });

  it("is for super-admins only", async () => {
    requireActionRole.mockResolvedValue({ ok: false, error: "no" });
    expect((await setReadOnlyFrom(SCHOOL, null)).ok).toBe(false);
    expect(requireActionRole).toHaveBeenCalledWith("super_admin");
    expect(update).not.toHaveBeenCalled();
  });

  it("refuses a past day, going by the school's own date", async () => {
    expect(await setReadOnlyFrom(SCHOOL, "2026-12-29")).toEqual({ ok: false, error: "Choose today or a later date." });
    expect(update).not.toHaveBeenCalled();
  });

  it("says so when the school does not exist", async () => {
    changed.mockResolvedValue({ data: [], error: null });
    expect((await setReadOnlyFrom(SCHOOL, null)).ok).toBe(false);
  });
});

describe("the check for actions that save with the service key", () => {
  it("refuses only at a view-only school", async () => {
    single.mockResolvedValue({ data: { read_only_from: "2026-12-30" }, error: null });
    expect(await viewOnlyFailure(SCHOOL)).toEqual({ ok: false, error: VIEW_ONLY });
    single.mockResolvedValue({ data: { read_only_from: "2026-12-31" }, error: null });
    expect(await viewOnlyFailure(SCHOOL)).toBeNull();
  });

  it("refuses when the school could not be read", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    single.mockResolvedValue({ data: null, error: { message: "down" } });
    expect((await viewOnlyFailure(SCHOOL))?.ok).toBe(false);
  });
});
