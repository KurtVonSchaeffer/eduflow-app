import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { fail, fromDbError, fromZodError, isActionFailure, ok, SESSION_EXPIRED } from "@/lib/action-result";

afterEach(() => vi.restoreAllMocks());

describe("action-result", () => {
  it("ok / fail shapes", () => {
    expect(ok(1)).toEqual({ ok: true, data: 1 });
    expect(fail("x", { a: ["b"] })).toEqual({ ok: false, error: "x", fieldErrors: { a: ["b"] } });
    expect(fail("x")).toEqual({ ok: false, error: "x" });
    expect(SESSION_EXPIRED).toBe("Your session has expired. Please sign in again.");
    expect(isActionFailure(fail("x"))).toBe(true);
    expect(isActionFailure({ id: 1 })).toBe(false);
  });

  it("maps db errors", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(fromDbError({ code: "23505", message: "dup" })).toEqual(fail("That already exists."));
    expect(fromDbError({ code: "42501", message: "rls" })).toEqual(fail("You do not have permission to do that."));
    expect(fromDbError({ code: "P0001", message: "Invalid or expired link code." })).toEqual(
      fail("Invalid or expired link code."),
    );
    expect(spy).not.toHaveBeenCalled();
    expect(fromDbError({ code: "XX000", message: "boom" })).toEqual(fail("Something went wrong. Please try again."));
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("builds fieldErrors from zod", () => {
    const schema = z.object({ name: z.string().min(2), nested: z.object({ n: z.number() }) });
    const r = schema.safeParse({ name: "a", nested: { n: "x" } });
    if (r.success) throw new Error("expected failure");
    const res = fromZodError(r.error);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.fieldErrors?.name).toHaveLength(1);
      expect(res.fieldErrors?.["nested.n"]).toHaveLength(1);
    }
  });
});
