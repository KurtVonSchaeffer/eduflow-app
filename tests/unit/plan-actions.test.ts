import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/revalidate", () => ({ revalidatePath: vi.fn() }));
const me = { id: "00000000-0000-4000-8000-000000000003", school_id: "00000000-0000-4000-8000-000000000010", role: "teacher" };
const requireActionRole = vi.fn();
vi.mock("@/lib/auth", () => ({ requireActionRole }));

const remove = vi.fn(async () => ({ error: null })); // the caller's own session
const download = vi.fn();
const list = vi.fn();
const removeRow = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabase: async () => ({
    from: () => ({ delete: () => ({ eq: () => ({ select: removeRow }) }) }),
    storage: { from: () => ({ remove, download, list }) },
  }),
}));
const upload = vi.fn<(path: string, bytes: Uint8Array, options: object) => Promise<{ error: null }>>(async () => ({ error: null })); // the server
const insert = vi.fn();
const removeChecked = vi.fn(async () => ({ error: null }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminSupabase: () => ({ from: () => ({ insert }), storage: { from: () => ({ upload, remove: removeChecked }) } }),
}));
const viewOnlyFailure = vi.fn();
vi.mock("@/features/schools/view-only", () => ({ viewOnlyFailure }));
const { preparePlanUpload, removePlan, savePlan } = await import("@/features/plans/actions");

const PDF = "application/pdf";
const details = { title: "Fractions", subject: "Maths", grade: 4, year: 2026, term: null, shared: false };
const path = `${me.school_id}/${me.id}/11111111-1111-4111-8111-111111111111-fractions.pdf`;

beforeEach(() => {
  vi.clearAllMocks();
  requireActionRole.mockResolvedValue(me);
  viewOnlyFailure.mockResolvedValue(null);
  list.mockResolvedValue({ data: [], error: null });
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

  it("clears away the caller's uploads that never became a plan, but not one still under way", async () => {
    const file = (name: string, minutesAgo: number) => ({ name, created_at: new Date(Date.now() - minutesAgo * 60_000).toISOString() });
    list.mockResolvedValue({ data: [file("old.pdf", 90), file("new.pdf", 5)], error: null });
    expect((await preparePlanUpload(details, { name: "x.pdf", size: 10, mime: PDF })).ok).toBe(true);
    expect(remove).toHaveBeenCalledWith([`${me.school_id}/${me.id}/old.pdf`]);
  });

  it("adds nothing at a view-only school", async () => {
    viewOnlyFailure.mockResolvedValue({ ok: false, error: "view-only" });
    expect((await preparePlanUpload(details, { name: "x.pdf", size: 10, mime: PDF })).ok).toBe(false);
    expect((await savePlan(details, path, "x.pdf")).ok).toBe(false);
    expect(remove).toHaveBeenCalledWith([path]); // the upload is still cleaned up
    expect(upload).not.toHaveBeenCalled();
    expect(insert).not.toHaveBeenCalled();
  });

  it("adds the plan with the server's own copy of the checked file", async () => {
    expect(await savePlan(details, path, "Fractions.pdf")).toEqual({ ok: true, data: null });
    const checked = upload.mock.calls[0][0];
    expect(checked).toMatch(new RegExp(`^${me.school_id}/plans/[0-9a-f-]{36}-Fractions\\.pdf$`));
    expect(upload).toHaveBeenCalledWith(checked, new TextEncoder().encode("%PDF-1.7"), { contentType: PDF, upsert: false });
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ owner_id: me.id, school_id: me.school_id, path: checked, mime_type: PDF, size_bytes: 8, shared: false }));
    expect(remove).toHaveBeenCalledWith([path]);
    expect(removeChecked).not.toHaveBeenCalled();
  });

  it("removes a file that only pretends to be a PDF", async () => {
    download.mockResolvedValue({ data: new Blob(["<script>"], { type: PDF }), error: null });
    expect((await savePlan(details, path, "x.pdf")).ok).toBe(false);
    expect(remove).toHaveBeenCalledWith([path]);
    expect(upload).not.toHaveBeenCalled();
    expect(insert).not.toHaveBeenCalled();
  });

  it("does not keep a copy when the plan could not be added", async () => {
    insert.mockResolvedValue({ error: { code: "23514", message: "" } });
    expect((await savePlan(details, path, "x.pdf")).ok).toBe(false);
    expect(removeChecked).toHaveBeenCalledWith([upload.mock.calls[0][0]]);
  });

  it("never touches a file outside the caller's folder", async () => {
    expect((await savePlan(details, path.replace(me.id, "00000000-0000-4000-8000-000000000004"), "x.pdf")).ok).toBe(false);
    expect(download).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
    expect(insert).not.toHaveBeenCalled();
  });
});

describe("removing a learning plan", () => {
  const id = "22222222-2222-4222-8222-222222222222";

  it("removes the file once the plan is gone", async () => {
    removeRow.mockResolvedValue({ data: [{ path: "s/plans/f.pdf" }], error: null });
    expect((await removePlan(id)).ok).toBe(true);
    expect(removeChecked).toHaveBeenCalledWith(["s/plans/f.pdf"]);
  });

  it("keeps the file when the plan may not be removed, such as when sharing just stopped", async () => {
    removeRow.mockResolvedValue({ data: [], error: null });
    expect((await removePlan(id)).ok).toBe(false);
    expect(removeChecked).not.toHaveBeenCalled();
  });
});
