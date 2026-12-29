import { after } from "next/server";
import { continueSchema, isSigned } from "@/features/messages/continue-alerts";
import { sendContactAlerts } from "@/features/messages/send-contact-alerts";

export const maxDuration = 300;

/** Sends the rest of a long run of parent emails. Called by the app itself (continueAlerts). */
export async function POST(request: Request) {
  const parsed = continueSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || !isSigned(parsed.data, request.headers.get("x-signature"))) return new Response(null, { status: 403 });
  const { kind, id, from } = parsed.data;
  after(() => sendContactAlerts(kind, id, from));
  return new Response(null, { status: 202 });
}
