import { afterEach, describe, expect, it, vi } from "vitest";
import { publicEnv, serverEnv } from "@/lib/env";

const valid = {
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key",
  SUPABASE_SERVICE_ROLE_KEY: "service-key",
  LINK_CODE_PEPPER: "p".repeat(32),
  NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
};

function stub(values: Record<string, string>) {
  vi.unstubAllEnvs();
  for (const key of Object.keys(valid)) vi.stubEnv(key, "");
  for (const [k, v] of Object.entries(values)) vi.stubEnv(k, v);
}

afterEach(() => vi.unstubAllEnvs());

describe("serverEnv", () => {
  it("throws listing missing vars", () => {
    stub({});
    expect(() => serverEnv()).toThrow(/SUPABASE_SERVICE_ROLE_KEY/);
    expect(() => serverEnv()).toThrow(/LINK_CODE_PEPPER/);
  });

  it("rejects non-URL supabase url", () => {
    stub({ ...valid, NEXT_PUBLIC_SUPABASE_URL: "nope" });
    expect(() => serverEnv()).toThrow(/NEXT_PUBLIC_SUPABASE_URL/);
  });

  it("returns parsed values", () => {
    stub(valid);
    expect(serverEnv()).toEqual(valid);
  });

  it("rejects a 31-char pepper", () => {
    stub({ ...valid, LINK_CODE_PEPPER: "p".repeat(31) });
    expect(() => serverEnv()).toThrow(/LINK_CODE_PEPPER/);
  });
});

describe("publicEnv", () => {
  it("returns only public vars", () => {
    stub({ ...valid, SUPABASE_SERVICE_ROLE_KEY: "", LINK_CODE_PEPPER: "" });
    expect(publicEnv()).toEqual({
      NEXT_PUBLIC_SUPABASE_URL: valid.NEXT_PUBLIC_SUPABASE_URL,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: valid.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      NEXT_PUBLIC_SITE_URL: valid.NEXT_PUBLIC_SITE_URL,
    });
  });
});
