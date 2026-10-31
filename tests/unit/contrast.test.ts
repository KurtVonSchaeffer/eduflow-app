import { describe, expect, test } from "vitest";
import { contrastRatio } from "@/lib/contrast";

describe("contrastRatio", () => {
  test("black on white is 21:1", () => {
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 0);
  });
  test("#777 on white is just under AA", () => {
    expect(contrastRatio("#777777", "#FFFFFF")).toBeCloseTo(4.48, 1);
  });
  test("order does not matter", () => {
    expect(contrastRatio("#FFFFFF", "#0E1116")).toBeCloseTo(contrastRatio("#0E1116", "#FFFFFF"), 5);
  });
});
