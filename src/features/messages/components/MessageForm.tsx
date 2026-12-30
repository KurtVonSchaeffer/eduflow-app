"use client";

import { Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Field, Textarea } from "@/components/ui/field";
import { markThreadRead, sendMessage, type ThreadKey } from "@/features/messages/actions";
import { MESSAGE_MAX } from "@/features/messages/schemas";
import { useT } from "@/lib/i18n/client";

const REFRESH_MS = 15_000;

/** Marks the conversation read when it shows new messages, sends replies when `canSend`, and keeps an open page up to date. */
export function MessageForm({ studentId, parentId, unread, lastId, canSend, opening = "" }: ThreadKey & { unread: number; lastId?: string; canSend: boolean; opening?: string }) {
  const t = useT();
  const [body, setBody] = useState(opening);
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  // In an effect, not while the page renders: links prefetch pages nobody has opened yet.
  useEffect(() => {
    const markRead = () => {
      if (unread > 0 && lastId) markThreadRead({ studentId, parentId }, lastId).catch(() => {}); // tried again on the next refresh
    };
    markRead();
    const timer = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      markRead();
      router.refresh();
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [studentId, parentId, unread, lastId, router]);

  if (!canSend) return <p className="text-sm text-ink-muted">{t("Your school has turned messages off, so you can only read this conversation.")}</p>;

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        startTransition(async () => {
          const result = await sendMessage({ studentId, parentId }, body);
          setError(result.ok ? undefined : (result.fieldErrors?.body?.[0] ?? result.error));
          if (result.ok) setBody((current) => (current === body ? "" : current)); // keep anything typed while sending
        });
      }}
    >
      <Field label={t("Message")} error={error && t.message(error)}>
        <Textarea value={body} maxLength={MESSAGE_MAX} required onChange={(e) => setBody(e.target.value)} />
      </Field>
      <Button type="submit" loading={pending} className="self-end">
        <Send aria-hidden className="size-4" />
        {t("Send")}
      </Button>
    </form>
  );
}
