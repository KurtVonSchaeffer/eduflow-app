import "server-only";
import { cache } from "react";
import { getProfile } from "@/lib/auth";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { english, translatorOf, type Translator } from "./index";

/** The signed-in person's translator, for server components (looked up once per page). */
export const getT = cache(async (): Promise<Translator> => translatorOf(await getProfile()));

/** Alerts wait on this lookup, so a slow one gives up and they go out in English. */
const LOOKUP_TIMEOUT_MS = 3000;
const LOOKUP_SIZE = 100; // the addresses go in the request's own address, which can't be very long

/**
 * The translator for each of these email addresses, looked up together so a slow database holds up a school-wide send
 * once and not for every parent. English for any that can't be looked up: an alert is never held back.
 */
export async function translatorsForEmails(emails: readonly string[]): Promise<(email: string) => Translator> {
  const supabase = createAdminSupabase();
  const lookups = Array.from({ length: Math.ceil(emails.length / LOOKUP_SIZE) }, async (_, i) => {
    const { data, error } = await supabase
      .from("profiles")
      .select("email, role, language")
      .in("email", emails.slice(i * LOOKUP_SIZE, (i + 1) * LOOKUP_SIZE))
      .retry(false)
      .abortSignal(AbortSignal.timeout(LOOKUP_TIMEOUT_MS));
    if (error) console.error("could not look up the language of some emails:", error.message);
    return data ?? [];
  });
  const found = new Map((await Promise.all(lookups)).flat().map((p) => [p.email, translatorOf(p)]));
  return (email) => found.get(email) ?? english;
}

export async function translatorForEmail(email: string): Promise<Translator> {
  return (await translatorsForEmails([email]))(email);
}
