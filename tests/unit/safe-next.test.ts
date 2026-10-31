import { describe, expect, it } from "vitest";
import { safeNext } from "@/features/auth/schemas";

describe("safeNext", () => {
  it("keeps same-origin paths with their query", () => {
    expect(safeNext("/teacher/incidents")).toBe("/teacher/incidents");
    expect(safeNext("/admin/students?q=SJA-001")).toBe("/admin/students?q=SJA-001");
  });
  it("rejects protocol-relative and absolute URLs", () => {
    for (const bad of ["//evil.com", "https://evil.com", "evil.com", "/\\evil.com", "/%5Cevil.com", "/%2F/evil.com"]) {
      expect(safeNext(bad), bad).toBeNull();
    }
  });
  it("rejects control characters that URL parsers strip", () => {
    for (const bad of ["/\t/evil.com", "/\n/evil.com", "/\r/evil.com", "/%09/evil.com"]) {
      expect(safeNext(bad), JSON.stringify(bad)).toBeNull();
    }
  });
  it("rejects non-strings", () => {
    expect(safeNext(null)).toBeNull();
    expect(safeNext(undefined)).toBeNull();
  });
});
