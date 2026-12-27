import "server-only";
import { formatSchoolDate } from "@/features/attendance/logic";
import { parseIsoDate } from "@/features/incidents/filters";
import { isUuid } from "@/lib/ids";
import { createServerSupabase } from "@/lib/supabase/server";

/**
 * How a parent's message starts when they come from "Message about this": `?about=homework:<id>`,
 * `update:<id>` or `absence:<date>`. Titles are looked up here (RLS), so links never carry them.
 */
export async function messageOpening(about: string | string[] | undefined, studentId: string): Promise<string> {
  if (typeof about !== "string") return "";
  const [kind, value = ""] = about.split(":", 2);
  if (kind === "absence") return parseIsoDate(value) ? `About attendance on ${formatSchoolDate(value)}: ` : "";
  if (!isUuid(value)) return "";
  const supabase = await createServerSupabase();
  if (kind === "homework") {
    const { data } = await supabase.from("homework").select("title").eq("id", value).maybeSingle();
    return data ? `About the homework "${data.title}": ` : "";
  }
  if (kind === "update") {
    const { data } = await supabase.from("parent_incidents").select("title").eq("id", value).eq("student_id", studentId).maybeSingle();
    return data?.title ? `About the update "${data.title}": ` : "";
  }
  return "";
}
