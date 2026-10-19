import { describe, expect, it } from "vitest";
import { formatDate, formatDateTime } from "@/lib/format";

describe("school-time formatting (Africa/Johannesburg)", () => {
  it("shows SAST, not the server's UTC", () => {
    // 22:30 UTC is 00:30 the next day in South Africa
    expect(formatDateTime("2026-10-17T22:30:00Z")).toBe("18 Oct 2026, 00:30");
    expect(formatDate("2026-10-17T22:30:00Z")).toBe("18 Oct 2026");
  });
});
