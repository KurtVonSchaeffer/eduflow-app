import { describe, expect, it } from "vitest";
import { twoFactorSchema } from "@/features/auth/schemas";
import { needsTwoFactor } from "@/lib/roles";
import { totp } from "../e2e/totp";

describe("needsTwoFactor", () => {
  it("is required for administrators until a code has been checked", () => {
    expect(needsTwoFactor("admin", "aal1")).toBe(true);
    expect(needsTwoFactor("super_admin", "aal1")).toBe(true);
    expect(needsTwoFactor("admin", null)).toBe(true); // unknown level counts as not verified
    expect(needsTwoFactor("admin", "aal2")).toBe(false);
  });

  it("is not required for teachers and parents", () => {
    expect(needsTwoFactor("teacher", "aal1")).toBe(false);
    expect(needsTwoFactor("parent", "aal1")).toBe(false);
  });
});

describe("twoFactorSchema", () => {
  it("accepts codes with or without a space and rejects anything else", () => {
    expect(twoFactorSchema.parse({ code: "123 456" }).code).toBe("123456");
    for (const code of ["12345", "1234567", "abcdef", "", null]) expect(twoFactorSchema.safeParse({ code }).success).toBe(false);
  });
});

it("the e2e code generator matches the RFC 6238 test vector", () => {
  expect(totp("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", 59_000)).toBe("287082");
});
