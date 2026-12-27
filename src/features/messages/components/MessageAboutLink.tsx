import { MessageCircle } from "lucide-react";
import Link from "next/link";

/** Opens the conversation with the class teachers, with the message already started (see about.ts). */
export function MessageAboutLink({ studentId, about, name }: { studentId: string; about: string; name: string }) {
  return (
    <Link
      href={`/parent/messages/${studentId}?about=${about}`}
      prefetch={false}
      aria-label={`Message teachers about ${name}`}
      className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-ink underline underline-offset-4"
    >
      <MessageCircle aria-hidden className="size-4" />
      Message about this
    </Link>
  );
}
