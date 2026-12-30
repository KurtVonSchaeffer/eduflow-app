import "server-only";
import { formatSchoolDate } from "@/features/attendance/logic";
import { parseIsoDate } from "@/features/incidents/filters";
import { isUuid } from "@/lib/ids";
import { createServerSupabase } from "@/lib/supabase/server";
import type { Translator } from "@/lib/i18n";

/**
 * How a parent's message starts when they come from "Message about this": `?about=homework:<id>`,
 * `update:<id>` or `absence:<date>`. Titles are looked up here (RLS), so links never carry them.
 */
export async function messageOpening(about: string | string[] | undefined, studentId: string, t: Translator): Promise<string> {
  if (typeof about !== "string") return "";
  const [kind, value = ""] = about.split(":", 2);
  if (kind === "absence") return parseIsoDate(value) ? t("About attendance on {date}: ", { date: formatSchoolDate(value, t.language) }) : "";
  if (!isUuid(value)) return "";
  const supabase = await createServerSupabase();
  if (kind === "homework") {
    const { data } = await supabase.from("homework").select("title").eq("id", value).maybeSingle();
    return data ? t('About the homework "{title}": ', { title: data.title }) : "";
  }
  if (kind === "update") {
    const { data } = await supabase.from("parent_incidents").select("title").eq("id", value).eq("student_id", studentId).maybeSingle();
    return data?.title ? t('About the update "{title}": ', { title: data.title }) : "";
  }
  return "";
}
