import { MessageCircle } from "lucide-react";
import Link from "next/link";
import { getT } from "@/lib/i18n/server";

/** Opens the conversation with the class teachers, with the message already started (see about.ts). */
export async function MessageAboutLink({ studentId, about, name }: { studentId: string; about: string; name: string }) {
  const t = await getT();
  return (
    <Link
      href={`/parent/messages/${studentId}?about=${about}`}
      prefetch={false}
      aria-label={t("Message teachers about {name}", { name })}
      className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-ink underline underline-offset-4"
    >
      <MessageCircle aria-hidden className="size-4" />
      {t("Message about this")}
    </Link>
  );
}
