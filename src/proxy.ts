import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/lib/database.types";
import { publicEnv } from "@/lib/env";
import type { Role } from "@/lib/roles";
import { applyAuthHeaders } from "@/lib/proxy-headers";
import { decideRoute } from "@/lib/routing";

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  // Cache-busting headers from @supabase/ssr; merged across setAll calls.
  let authHeaders: Record<string, string> = {};
  const env = publicEnv();

  const supabase = createServerClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        authHeaders = { ...authHeaders, ...headers };
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
        applyAuthHeaders(response, authHeaders);
      },
    },
  });

  const { data: userData } = await supabase.auth.getUser();
  let role: Role | null = null;
  if (userData.user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role, status")
      .eq("id", userData.user.id)
      .maybeSingle();
    if (profile && profile.status === "active") role = profile.role;
  }

  const decision = decideRoute(request.nextUrl.pathname, role);
  if (decision.action === "redirect") {
    const redirect = NextResponse.redirect(new URL(decision.to, request.url));
    // Carry over refreshed session cookies.
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    applyAuthHeaders(redirect, authHeaders);
    return redirect;
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
