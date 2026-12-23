import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { isUuid } from "@/lib/ids";
import { createServerSupabase } from "@/lib/supabase/server";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  await requireRole("parent");
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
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
