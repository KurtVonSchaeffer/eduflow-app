import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/revalidate", () => ({ revalidatePath: vi.fn() }));
const me = { id: "00000000-0000-4000-8000-000000000003", school_id: "00000000-0000-4000-8000-000000000010", role: "teacher" };
const requireActionRole = vi.fn();
vi.mock("@/lib/auth", () => ({ requireActionRole }));

const remove = vi.fn(async () => ({ error: null }));
const download = vi.fn();
const insert = vi.fn();
const existing = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabase: async () => ({
    from: () => ({ insert, select: () => ({ eq: () => ({ maybeSingle: existing }) }) }),
    storage: { from: () => ({ remove, download }) },
  }),
}));
const { preparePlanUpload, savePlan } = await import("@/features/plans/actions");

const PDF = "application/pdf";
const details = { title: "Fractions", subject: "Maths", grade: 4, year: 2026, term: null, shared: false };
const path = `${me.school_id}/${me.id}/11111111-1111-4111-8111-111111111111-fractions.pdf`;

beforeEach(() => {
  vi.clearAllMocks();
  requireActionRole.mockResolvedValue(me);
  existing.mockResolvedValue({ data: null, error: null });
  insert.mockResolvedValue({ error: null });
  download.mockResolvedValue({ data: new Blob(["%PDF-1.7"], { type: PDF }), error: null });
});

describe("adding a learning plan", () => {
  it("gives a place in the teacher's own folder, with a safe name", async () => {
    const result = await preparePlanUpload(details, { name: "../Fractions térm 1.pdf", size: 10, mime: PDF });
    expect(result.ok && result.data.path).toMatch(new RegExp(`^${me.school_id}/${me.id}/[0-9a-f-]{36}-Fractions-term-1\\.pdf$`));
  });

  it("refuses other kinds of file before uploading", async () => {
    expect((await preparePlanUpload(details, { name: "x.exe", size: 10, mime: "application/x-msdownload" })).ok).toBe(false);
  });

  it("saves a file that is what it says it is", async () => {
    expect(await savePlan(details, path, "Fractions.pdf")).toEqual({ ok: true, data: null });
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ owner_id: me.id, school_id: me.school_id, path, mime_type: PDF, size_bytes: 8, shared: false }));
    expect(remove).not.toHaveBeenCalled();
  });

  it("removes a file that only pretends to be a PDF", async () => {
    download.mockResolvedValue({ data: new Blob(["<script>"], { type: PDF }), error: null });
    expect((await savePlan(details, path, "x.pdf")).ok).toBe(false);
    expect(remove).toHaveBeenCalledWith([path]);
    expect(insert).not.toHaveBeenCalled();
  });

  it("never touches a file outside the caller's folder, or one already added", async () => {
    expect((await savePlan(details, path.replace(me.id, "00000000-0000-4000-8000-000000000004"), "x.pdf")).ok).toBe(false);
    existing.mockResolvedValue({ data: { id: "p" }, error: null });
    expect((await savePlan(details, path, "x.pdf")).ok).toBe(false);
    expect(download).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
  });
});
