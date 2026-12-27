"use client";

import { Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Field, Textarea } from "@/components/ui/field";
import { markThreadRead, sendMessage, type ThreadKey } from "@/features/messages/actions";
import { MESSAGE_MAX } from "@/features/messages/schemas";

const REFRESH_MS = 15_000;

/** Marks the conversation read when it shows new messages, sends replies when `canSend`, and keeps an open page up to date. */
export function MessageForm({ studentId, parentId, unread, canSend, opening = "" }: ThreadKey & { unread: number; canSend: boolean; opening?: string }) {
  const [body, setBody] = useState(opening);
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  // In an effect, not while the page renders: links prefetch pages nobody has opened yet.
  useEffect(() => {
    if (unread > 0) void markThreadRead({ studentId, parentId });
  }, [studentId, parentId, unread]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [router]);

  if (!canSend) return <p className="text-sm text-ink-muted">Your school has turned messages off, so you can only read this conversation.</p>;

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        startTransition(async () => {
          const result = await sendMessage({ studentId, parentId }, body);
          setError(result.ok ? undefined : (result.fieldErrors?.body?.[0] ?? result.error));
          if (result.ok) setBody("");
        });
      }}
    >
      <Field label="Message" error={error}>
        <Textarea value={body} maxLength={MESSAGE_MAX} required onChange={(e) => setBody(e.target.value)} />
      </Field>
      <Button type="submit" loading={pending} className="self-end">
        <Send aria-hidden className="size-4" />
        Send
      </Button>
    </form>
  );
}
