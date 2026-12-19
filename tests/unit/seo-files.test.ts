import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://x.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon");
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://eduflow.example");
});
afterEach(() => vi.unstubAllEnvs());

describe("robots", () => {
  it("keeps crawlers out of signed-in areas, sign-in pages and files", () => {
    const rules = robots().rules;
    expect(Array.isArray(rules) ? rules : [rules]).toEqual([
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/teacher", "/parent", "/super-admin", "/auth", "/attachments", "/dev"],
      },
    ]);
  });

  it("points at the sitemap on the site's own address", () => {
    expect(robots().sitemap).toBe("https://eduflow.example/sitemap.xml");
  });
});

describe("sitemap", () => {
  it("lists the public pages on the site's own address", () => {
    expect(sitemap().map((entry) => entry.url)).toEqual([
      "https://eduflow.example/",
      "https://eduflow.example/security",
      "https://eduflow.example/demo",
      "https://eduflow.example/privacy",
      "https://eduflow.example/terms",
    ]);
  });
});
