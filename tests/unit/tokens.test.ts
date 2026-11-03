import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { contrastRatio } from "@/lib/contrast";
import { colors, gradients, textPairs, type Tone } from "@/styles/tokens";

const tones: Tone[] = ["mint", "rose", "peach", "lavender", "sky"];

describe("design tokens", () => {
  test.each(textPairs.map((p) => [p.label, p] as const))("%s meets its contrast minimum", (_label, p) => {
    expect(contrastRatio(p.fg, p.bg)).toBeGreaterThanOrEqual(p.min);
  });

  test("ink is checked on every gradient stop", () => {
    for (const t of tones)
      for (const stop of ["from", "to"] as const)
        expect(textPairs.some((p) => p.fg === colors.ink && p.bg === gradients[t][stop] && p.min >= 4.5)).toBe(true);
  });

  test("globals.css mirrors every token value", () => {
    const css = readFileSync("src/app/globals.css", "utf8").toUpperCase();
    const values = [...Object.values(colors), ...Object.values(gradients).flatMap((g) => [g.from, g.to, g.ink])];
    for (const v of values) expect(css).toContain(v.toUpperCase());
  });
});
