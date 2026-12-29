import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { publicEnv, serverEnv } from "@/lib/env";

/** Emails that can go to more parents than one run has time for. */
export const continueSchema = z.object({ kind: z.enum(["fee", "report"]), id: z.uuid(), from: z.number().int().positive() });
export type Continuation = z.infer<typeof continueSchema>;

/** Only the app itself knows the key, so nobody else can start a send. */
function sign({ kind, id, from }: Continuation): string {
  return createHmac("sha256", serverEnv().SUPABASE_SERVICE_ROLE_KEY).update(`continue-alerts:${kind}:${id}:${from}`).digest("hex");
}

export function isSigned(rest: Continuation, signature: string | null): boolean {
  const expected = Buffer.from(sign(rest));
  const given = Buffer.from(signature ?? "");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** Asks the app to send the rest in a new request, which gets its own time limit. */
export async function continueAlerts(rest: Continuation): Promise<void> {
  const res = await fetch(new URL("/alerts/continue", publicEnv().NEXT_PUBLIC_SITE_URL), {
    method: "POST",
    headers: { "content-type": "application/json", "x-signature": sign(rest) },
    body: JSON.stringify(rest),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`could not hand over the emails from number ${rest.from + 1}: ${res.status}`);
}
