import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/revalidate", () => ({ revalidatePath: vi.fn() }));
const requireActionRole = vi.fn();
vi.mock("@/lib/auth", () => ({ requireActionRole }));
const rpc = vi.fn();
vi.mock("@/lib/supabase/server", () => ({ createServerSupabase: async () => ({ rpc }) }));
const remove = vi.fn();
vi.mock("@/lib/supabase/admin", () => ({ createAdminSupabase: () => ({ storage: { from: () => ({ remove }) } }) }));

const { approveDeletion, refuseDeletion } = await import("@/features/privacy/actions");
const { addChildSchema } = await import("@/features/auth/schemas");

const REQUEST = "00000000-0000-4000-8000-000000000099";
const called = (name: string) => rpc.mock.calls.filter(([n]) => n === name);
let paths: string[];
let listError: { code: string; message: string } | null;

beforeEach(() => {
  vi.clearAllMocks();
  paths = ["a.png", "b.png"];
  listError = null;
  requireActionRole.mockResolvedValue({ id: "admin", role: "admin" });
  remove.mockResolvedValue({ error: null });
  rpc.mockImplementation(async (name: string) => (name === "learner_deletion_files" ? { data: listError ? null : paths, error: listError } : { data: null, error: null }));
});

describe("approving a deletion", () => {
  it("removes the files, then the records", async () => {
    expect(await approveDeletion(REQUEST)).toEqual({ ok: true, data: null });
    expect(remove).toHaveBeenCalledWith(paths);
    expect(rpc).toHaveBeenLastCalledWith("approve_learner_deletion", { p_request: REQUEST });
    expect(remove.mock.invocationCallOrder[0]).toBeLessThan(rpc.mock.invocationCallOrder[1]);
  });

  it("keeps the records when a file could not be removed", async () => {
    remove.mockResolvedValue({ error: { message: "down" } });
    expect((await approveDeletion(REQUEST)).ok).toBe(false);
    expect(called("approve_learner_deletion")).toHaveLength(0);
  });

  it("removes a long list of files in parts", async () => {
    paths = Array.from({ length: 250 }, (_, i) => `${i}.png`);
    await approveDeletion(REQUEST);
    expect(remove.mock.calls.flatMap(([part]) => part)).toEqual(paths);
    expect(remove).toHaveBeenCalledTimes(3);
  });

  it("touches no file when the database refuses the caller", async () => {
    listError = { code: "P0001", message: "That request could not be found, or was already decided." };
    expect(await approveDeletion(REQUEST)).toEqual({ ok: false, error: listError.message });
    expect(remove).not.toHaveBeenCalled();
  });

  it("does nothing for anyone but an administrator", async () => {
    requireActionRole.mockResolvedValue({ ok: false, error: "No" });
    expect((await approveDeletion(REQUEST)).ok).toBe(false);
    expect((await refuseDeletion(REQUEST, "x")).ok).toBe(false);
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe("linking a child", () => {
  it("needs the privacy policy to be accepted", () => {
    expect(addChildSchema.safeParse({ code: "SJA-ABC-DEF", acceptPrivacy: "on" }).success).toBe(true);
    expect(addChildSchema.safeParse({ code: "SJA-ABC-DEF", acceptPrivacy: null }).success).toBe(false);
  });
});
