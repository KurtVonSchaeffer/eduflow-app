import "server-only";
import type { Tables } from "@/lib/database.types";
import { createServerSupabase } from "@/lib/supabase/server";

export type DemoRequestRow = Tables<"demo_requests">;

/** Super-admin only (RLS): every demo request, newest first. */
export async function listDemoRequests(): Promise<DemoRequestRow[]> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("demo_requests").select("*").order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function countNewDemoRequests(): Promise<number> {
  const supabase = await createServerSupabase();
  const { count, error } = await supabase.from("demo_requests").select("id", { count: "exact", head: true }).eq("status", "new");
  if (error) throw error;
  return count ?? 0;
}
