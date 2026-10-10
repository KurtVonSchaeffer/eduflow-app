import { describe, expect, it } from "vitest";
import { isPlausibleLinkCode, normalizeLinkCode } from "@/lib/link-code";

describe("link-code", () => {
  it("normalizes", () => {
    expect(normalizeLinkCode("sja 7kq-m2p")).toBe("SJA7KQM2P");
    expect(normalizeLinkCode(" SJA-7KQ-M2P ")).toBe("SJA7KQM2P");
  });
  it("checks plausibility", () => {
    expect(isPlausibleLinkCode("hello")).toBe(false);
    expect(isPlausibleLinkCode("SJA-7KQ-M2P")).toBe(true);
    expect(isPlausibleLinkCode("SJA-0KQ-M2P")).toBe(false);
    expect(isPlausibleLinkCode("SJA-7KQ")).toBe(false);
  });
});
