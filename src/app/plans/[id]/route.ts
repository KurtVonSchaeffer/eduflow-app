import { getProfile } from "@/lib/auth";
import { isUuid } from "@/lib/ids";
import { createServerSupabase } from "@/lib/supabase/server";

const TEXT = { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "private, no-store" };
const refuse = (message: string, status: number) => new Response(message, { status, headers: TEXT });

/**
 * Downloads one learning plan, as src/app/attachments does for attachments: RLS decides whether the
 * caller can read its row, then a 60-second link is made with their own session. Plans the caller may
 * not read and plans that don't exist answer the same.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = await getProfile();
  if (!profile || profile.status !== "active") return refuse("Please sign in to open this file.", 401);
  const supabase = await createServerSupabase();
  const { data: plan } = isUuid(id) ? await supabase.from("learning_plans").select("path, file_name").eq("id", id).maybeSingle() : { data: null };
  if (!plan) return refuse("You do not have access to this file.", 403);
  const { data, error } = await supabase.storage.from("learning-plans").createSignedUrl(plan.path, 60, { download: plan.file_name });
  if (error || !data?.signedUrl) return refuse("This file could not be opened. Please try again.", 404);
  return new Response(null, {
    status: 302,
    headers: { Location: data.signedUrl, "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" },
  });
}
