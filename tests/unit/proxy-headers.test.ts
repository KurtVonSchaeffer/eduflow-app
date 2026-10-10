import { NextResponse } from "next/server";
import { describe, expect, it } from "vitest";
import { applyAuthHeaders } from "@/lib/proxy-headers";

const headers = {
  "Cache-Control": "private, no-cache, no-store, must-revalidate, max-age=0",
  Expires: "0",
  Pragma: "no-cache",
};

describe("applyAuthHeaders", () => {
  it("sets every header on the response", () => {
    const res = applyAuthHeaders(NextResponse.next(), headers);
    expect(res.headers.get("cache-control")).toBe(headers["Cache-Control"]);
    expect(res.headers.get("expires")).toBe("0");
    expect(res.headers.get("pragma")).toBe("no-cache");
  });

  it("works on redirects alongside copied cookies", () => {
    const res = applyAuthHeaders(NextResponse.redirect("http://localhost/x"), headers);
    res.cookies.set("sb", "1");
    expect(res.headers.get("cache-control")).toContain("no-store");
    expect(res.cookies.get("sb")?.value).toBe("1");
  });

  it("is a no-op for empty headers", () => {
    const res = applyAuthHeaders(NextResponse.next(), {});
    expect(res.headers.get("cache-control")).toBeNull();
  });
});
