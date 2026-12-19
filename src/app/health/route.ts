import { NextResponse } from "next/server";
import { publicEnv } from "@/lib/env";

// For uptime monitors: 503 when the app cannot reach Supabase (paused project, outage).
export const dynamic = "force-dynamic";

const TIMEOUT_MS = 5_000;

export async function GET() {
  const env = publicEnv();
  try {
    const res = await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/health`, {
      headers: { apikey: env.NEXT_PUBLIC_SUPABASE_ANON_KEY },
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (res.ok) return NextResponse.json({ status: "ok" });
    console.error("health: Supabase answered", res.status);
  } catch (error) {
    console.error("health: Supabase unreachable", error instanceof Error ? error.message : error);
  }
  return NextResponse.json({ status: "unavailable" }, { status: 503 });
}
