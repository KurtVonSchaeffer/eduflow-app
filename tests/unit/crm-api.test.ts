import { afterEach, beforeEach, expect, it, vi } from "vitest";

type Row = { id: string; name: string; slug: string; read_only_from: string | null };
const KEY = "k".repeat(32);
const ID = "6f9619ff-8b86-4d01-b42d-00cf4fc964ff";
const school: Row = { id: ID, name: "Saint Jude's", slug: "st-jude", read_only_from: null };

let rows: Row[];
let dbError: { message: string } | null;
const createAdminSupabase = vi.fn(() => ({
  from: () => ({
    select: () => ({ gt: () => ({ order: () => ({ limit: async () => ({ data: dbError ? null : rows, error: dbError }) }) }) }),
    update: (change: Partial<Row>) => ({
      eq: (_column: string, id: string) => ({
        select: () => ({
          maybeSingle: async () => {
            if (dbError) return { data: null, error: dbError };
            rows = rows.map((r) => (r.id === id ? { ...r, ...change } : r));
            return { data: rows.find((r) => r.id === id) ?? null, error: null };
          },
        }),
      }),
    }),
  }),
}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminSupabase }));

const { GET } = await import("@/app/api/crm/schools/route");
const { PATCH } = await import("@/app/api/crm/schools/[id]/route");

const list = (authorization = `Bearer ${KEY}`) => GET(new Request("https://site.test/api/crm/schools", { headers: { authorization } }));
const patch = (body: unknown, { id = ID, authorization = `Bearer ${KEY}` } = {}) =>
  PATCH(
    new Request(`https://site.test/api/crm/schools/${id}`, {
      method: "PATCH",
      headers: { authorization },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    { params: Promise.resolve({ id }) },
  );

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2027-01-10T22:30:00Z"), toFake: ["Date"] }); // already 11 January in South Africa
  vi.stubEnv("CRM_API_KEY", KEY);
  rows = [school];
  dbError = null;
  createAdminSupabase.mockClear();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

it("refuses anyone without the key, before touching the database", async () => {
  for (const authorization of ["", "Bearer ", KEY, "Bearer wrong", `Bearer ${KEY}x`]) {
    expect((await list(authorization)).status).toBe(401);
    expect((await patch({ readOnlyFrom: null }, { authorization })).status).toBe(401);
  }
  expect(createAdminSupabase).not.toHaveBeenCalled();
});

it.each(["", "short"])("is off when the key is %j", async (key) => {
  vi.stubEnv("CRM_API_KEY", key);
  expect((await list(`Bearer ${key}`)).status).toBe(401);
  expect((await patch({ readOnlyFrom: null }, { authorization: `Bearer ${key}` })).status).toBe(401);
  expect(createAdminSupabase).not.toHaveBeenCalled();
});

it("lists each school with its status on the South African date", async () => {
  rows = [null, "2027-01-12", "2027-01-11"].map((read_only_from) => ({ ...school, read_only_from }));
  const res = await list();
  expect(res.status).toBe(200);
  expect(res.headers.get("cache-control")).toBe("no-store");
  const same = { id: ID, name: "Saint Jude's", slug: "st-jude" };
  expect(await res.json()).toEqual({
    schools: [
      { ...same, status: "active", readOnlyFrom: null },
      { ...same, status: "scheduled", readOnlyFrom: "2027-01-12" },
      { ...same, status: "suspended", readOnlyFrom: "2027-01-11" },
    ],
  });
});

it("suspends a school from a date, and restores it", async () => {
  const suspended = await patch({ readOnlyFrom: "2027-01-11" });
  expect(suspended.status).toBe(200);
  expect(await suspended.json()).toMatchObject({ id: ID, status: "suspended", readOnlyFrom: "2027-01-11" });
  expect(await (await patch({ readOnlyFrom: null })).json()).toMatchObject({ id: ID, status: "active", readOnlyFrom: null });
});

it.each([["not json"], [{}], [null], [{ readOnlyFrom: "2027-01-10" }], [{ readOnlyFrom: "2027-02-30" }], [{ readOnlyFrom: "" }], [{ readOnlyFrom: null, name: "Renamed" }]])(
  "changes nothing for %j",
  async (body) => {
    const res = await patch(body);
    expect(res.status).toBe(400);
    expect((await res.json()).error).toEqual(expect.any(String));
    expect(createAdminSupabase).not.toHaveBeenCalled();
  },
);

it("says when there is no such school", async () => {
  expect((await patch({ readOnlyFrom: null }, { id: "1" })).status).toBe(404);
  expect((await patch({ readOnlyFrom: null }, { id: "6f9619ff-8b86-4d01-b42d-00cf4fc96400" })).status).toBe(404);
});

it("logs a database error without passing it on", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  dbError = { message: "secret detail" };
  for (const res of [await list(), await patch({ readOnlyFrom: null })]) {
    expect(res.status).toBe(500);
    expect(await res.text()).not.toContain("secret detail");
  }
  expect(log).toHaveBeenCalledTimes(2);
});
