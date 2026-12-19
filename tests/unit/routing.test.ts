import { describe, expect, it } from "vitest";
import { decideRoute, roleHome } from "@/lib/routing";

describe("roleHome", () => {
  it("maps every role", () => {
    expect(roleHome("super_admin")).toBe("/super-admin/dashboard");
    expect(roleHome("admin")).toBe("/admin/dashboard");
    expect(roleHome("teacher")).toBe("/teacher/dashboard");
    expect(roleHome("parent")).toBe("/parent/dashboard");
  });
});

describe("decideRoute", () => {
  it("preserves next for signed-out portal access", () => {
    expect(decideRoute("/teacher/incidents/new", null)).toEqual({
      action: "redirect",
      to: "/auth/login?next=%2Fteacher%2Fincidents%2Fnew",
    });
  });
  it("redirects wrong portal to role home", () => {
    expect(decideRoute("/admin/students", "parent")).toEqual({ action: "redirect", to: "/parent/dashboard" });
    expect(decideRoute("/super-admin/dashboard", "admin")).toEqual({ action: "redirect", to: "/admin/dashboard" });
    expect(decideRoute("/admin/dashboard", "super_admin")).toEqual({ action: "redirect", to: "/super-admin/dashboard" });
  });
  it("allows the matching portal", () => {
    expect(decideRoute("/admin/students", "admin")).toEqual({ action: "next" });
    expect(decideRoute("/admin", "admin")).toEqual({ action: "next" });
    expect(decideRoute("/super-admin/dashboard", "super_admin")).toEqual({ action: "next" });
  });
  it("matches prefixes by whole segment", () => {
    expect(decideRoute("/administrator", null)).toEqual({ action: "next" });
    expect(decideRoute("/administrator", "parent")).toEqual({ action: "next" });
  });
  it("sends signed-in users away from auth pages", () => {
    expect(decideRoute("/auth/login", "teacher")).toEqual({ action: "redirect", to: "/teacher/dashboard" });
    expect(decideRoute("/auth/signup", "parent")).toEqual({ action: "redirect", to: "/parent/dashboard" });
  });
  it("passes everything else", () => {
    expect(decideRoute("/", null)).toEqual({ action: "next" });
    expect(decideRoute("/auth/login", null)).toEqual({ action: "next" });
    expect(decideRoute("/", "admin")).toEqual({ action: "next" });
  });
  it("sends administrators who still owe a code to the two-factor page", () => {
    const twoFactor = { action: "redirect", to: "/auth/two-factor?next=%2Fadmin%2Fstudents" };
    expect(decideRoute("/admin/students", "admin", true)).toEqual(twoFactor);
    expect(decideRoute("/admin/students", "admin", false)).toEqual({ action: "next" });
    expect(decideRoute("/auth/two-factor", "admin", true)).toEqual({ action: "next" });
    expect(decideRoute("/", "admin", true)).toEqual({ action: "next" });
  });
});
