import type { NextResponse } from "next/server";

/** Apply the no-cache headers @supabase/ssr passes to setAll so auth-cookie responses are never cached. */
export function applyAuthHeaders<T extends NextResponse>(response: T, headers: Record<string, string>): T {
  for (const [name, value] of Object.entries(headers)) response.headers.set(name, value);
  return response;
}
