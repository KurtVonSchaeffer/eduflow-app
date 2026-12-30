import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

describe("service-role key", () => {
  it("is never imported from a client component", () => {
    const files = walk(path.resolve("src")).filter((f) => /\.(ts|tsx)$/.test(f));
    const leaks: string[] = [];
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      if (!text.includes("createAdminSupabase") && !text.includes("SUPABASE_SERVICE_ROLE_KEY")) continue;
      if (text.includes('"use client"') || text.includes("'use client'")) leaks.push(file);
    }
    expect(leaks).toEqual([]);
  });

  it("is not named as a NEXT_PUBLIC_ variable", () => {
    const envExample = readFileSync(path.resolve(".env.example"), "utf8");
    expect(envExample).not.toMatch(/NEXT_PUBLIC_.*SERVICE/);
  });
});
