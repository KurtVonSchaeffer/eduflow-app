import { plural } from "@/lib/format";

/** How far the emails for one announcement have got. */
export type EmailSummary = { total: number; sent: number; sending: boolean };

export function emailSummaryLabel({ total, sent, sending }: EmailSummary): string {
  if (sending) return `Emailing parents: ${sent} of ${total}`;
  return sent === total ? `Emailed ${plural(total, "parent")}` : `Emailed ${sent} of ${plural(total, "parent")}`;
}
