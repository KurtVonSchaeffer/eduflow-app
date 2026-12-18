import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { hashEmail, hashIp } from "@/lib/ip";

describe("hashIp", () => {
  beforeEach(() => vi.stubEnv("LINK_CODE_PEPPER", "p".repeat(40)));
  afterEach(() => vi.unstubAllEnvs());

  it("uses the first forwarded ip", () => {
    const a = hashIp(new Headers({ "x-forwarded-for": "1.1.1.1, 2.2.2.2" }));
    const b = hashIp(new Headers({ "x-forwarded-for": "1.1.1.1" }));
    expect(a).toBe(b);
    expect(a).toMatch(/^[0-9a-f]{64}$/);
  });

  it("falls back to x-real-ip, then unknown", () => {
    const real = hashIp(new Headers({ "x-real-ip": "3.3.3.3" }));
    const viaForwarded = hashIp(new Headers({ "x-forwarded-for": "3.3.3.3" }));
    expect(real).toBe(viaForwarded);
    expect(hashIp(new Headers())).not.toBe(real);
  });

  it("depends on the pepper", () => {
    const before = hashIp(new Headers({ "x-real-ip": "4.4.4.4" }));
    vi.stubEnv("LINK_CODE_PEPPER", "q".repeat(40));
    expect(hashIp(new Headers({ "x-real-ip": "4.4.4.4" }))).not.toBe(before);
  });
});

describe("hashIp IPv6 grouping", () => {
  beforeEach(() => vi.stubEnv("LINK_CODE_PEPPER", "p".repeat(40)));
  afterEach(() => vi.unstubAllEnvs());

  it("groups IPv6 addresses by /64", () => {
    const a = hashIp(new Headers({ "x-forwarded-for": "2001:db8:abcd:12::1" }));
    const b = hashIp(new Headers({ "x-forwarded-for": "2001:db8:abcd:12:ffff:ffff:ffff:fffe" }));
    const other = hashIp(new Headers({ "x-forwarded-for": "2001:db8:abcd:13::1" }));
    expect(a).toBe(b);
    expect(a).not.toBe(other);
  });

  it("keeps IPv4 addresses distinct", () => {
    expect(hashIp(new Headers({ "x-real-ip": "10.0.0.1" }))).not.toBe(hashIp(new Headers({ "x-real-ip": "10.0.0.2" })));
  });
});

describe("hashEmail", () => {
  beforeEach(() => vi.stubEnv("LINK_CODE_PEPPER", "p".repeat(40)));
  afterEach(() => vi.unstubAllEnvs());

  it("treats case and surrounding spaces as the same account", () => {
    expect(hashEmail(" Teacher@School.test ")).toBe(hashEmail("teacher@school.test"));
  });

  it("never contains the email and differs per address", () => {
    expect(hashEmail("a@school.test")).toMatch(/^[0-9a-f]{64}$/);
    expect(hashEmail("a@school.test")).not.toBe(hashEmail("b@school.test"));
  });
});
