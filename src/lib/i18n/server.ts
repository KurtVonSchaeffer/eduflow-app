import "server-only";
import { cache } from "react";
import { getProfile } from "@/lib/auth";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { english, translatorOf, type Translator } from "./index";

/** The signed-in person's translator, for server components (looked up once per page). */
export const getT = cache(async (): Promise<Translator> => translatorOf(await getProfile()));

/** The translator for whoever has this email address. English when it can't be looked up: an alert is never held back. */
export async function translatorForEmail(email: string): Promise<Translator> {
  const { data, error } = await createAdminSupabase().from("profiles").select("role, language").eq("email", email).maybeSingle();
  if (error) {
    console.error("could not look up an email's language:", error.message);
    return english;
  }
  return translatorOf(data);
}
