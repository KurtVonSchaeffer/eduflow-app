import { describe, expect, it } from "vitest";
import { roleHome } from "@/lib/routing";

describe("roleHome", () => {
  it("maps every role", () => {
    expect(roleHome("super_admin")).toBe("/super-admin/dashboard");
    expect(roleHome("admin")).toBe("/admin/dashboard");
    expect(roleHome("teacher")).toBe("/teacher/dashboard");
    expect(roleHome("parent")).toBe("/parent/dashboard");
  });
});
