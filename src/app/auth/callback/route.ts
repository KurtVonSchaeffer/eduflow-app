import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/features/auth/schemas";
import { publicEnv } from "@/lib/env";
import { createServerSupabase } from "@/lib/supabase/server";

/**
 * PKCE code exchange only. Emailed links go to /auth/confirm, which verifies on a button press
 * so that mail scanners pre-opening links cannot consume the one-time token.
 */
export async function GET(request: NextRequest) {
  const site = publicEnv().NEXT_PUBLIC_SITE_URL;
  const code = request.nextUrl.searchParams.get("code");
  const next = safeNext(request.nextUrl.searchParams.get("next")) ?? "/";
  if (code) {
    const supabase = await createServerSupabase();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, site));
  }
  return NextResponse.redirect(new URL("/auth/login?error=link", site));
}
