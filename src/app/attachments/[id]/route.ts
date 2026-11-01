import type { NextRequest } from "next/server";
import { getProfile } from "@/lib/auth";
import { isUuid } from "@/lib/ids";
import { createServerSupabase } from "@/lib/supabase/server";

const TEXT = { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "private, no-store" };

/**
 * Opens one attachment: checks the caller can read its row (attachments RLS mirrors the
 * incident / announcement access rules), then redirects to a 60-second signed URL created with
 * the caller's own session (storage RLS checks again). `?download=1` saves instead of opening.
 * Rows the caller may not read and rows that don't exist both answer 403, so ids reveal nothing.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = await getProfile();
  if (!profile || profile.status !== "active") {
    return new Response("Please sign in to open this file.", { status: 401, headers: TEXT });
  }
  if (!isUuid(id)) return new Response("You do not have access to this file.", { status: 403, headers: TEXT });

  const supabase = await createServerSupabase();
  const { data: row } = await supabase.from("attachments").select("path, file_name").eq("id", id).maybeSingle();
  if (!row) return new Response("You do not have access to this file.", { status: 403, headers: TEXT });

  const download = request.nextUrl.searchParams.get("download") === "1";
  const { data, error } = await supabase.storage
    .from("attachments")
    .createSignedUrl(row.path, 60, download ? { download: row.file_name } : undefined);
  if (error || !data?.signedUrl) {
    return new Response("This file could not be opened. Please try again.", { status: 404, headers: TEXT });
  }
  return new Response(null, {
    status: 302,
    headers: { Location: data.signedUrl, "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" },
  });
}
