import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { isUuid } from "@/lib/ids";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { createServerSupabase } from "@/lib/supabase/server";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const profile = await requireRole("parent");
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const { data: claim, error: limitError } = await createAdminSupabase().rpc("claim_attempt", {
    p_buckets: [`export:parent:${profile.id}`],
    p_max: [10],
    p_window_seconds: 60 * 60,
  });
  if (limitError || !claim) {
    return NextResponse.json({ error: "Too many downloads. Please wait and try again." }, { status: 429 });
  }

  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("export_learner_data", { p_student: id });
  if (error || !data) return NextResponse.json({ error: "You do not have permission to do that." }, { status: 403 });
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="learner-${id}.json"`,
    },
  });
}
