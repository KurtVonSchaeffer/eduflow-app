import { expect, test } from "vitest";
import { greetingFor } from "@/components/shell/greeting";

test("greeting follows Johannesburg time", () => {
  expect(greetingFor(new Date("2026-10-31T05:00:00Z"))).toBe("Good morning"); // 07:00 SAST
  expect(greetingFor(new Date("2026-10-31T09:59:00Z"))).toBe("Good morning"); // 11:59
  expect(greetingFor(new Date("2026-10-31T10:00:00Z"))).toBe("Good afternoon"); // 12:00
  expect(greetingFor(new Date("2026-10-31T14:59:00Z"))).toBe("Good afternoon"); // 16:59
  expect(greetingFor(new Date("2026-10-31T15:00:00Z"))).toBe("Good evening"); // 17:00
  expect(greetingFor(new Date("2026-10-31T22:30:00Z"))).toBe("Good evening"); // 00:30
});
