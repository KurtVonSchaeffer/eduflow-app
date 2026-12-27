import type { Message } from "@/features/messages/queries";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format";
import { getT } from "@/lib/i18n/server";

/** Messages as plain text (escaped by React), oldest first. `side`: whose messages sit on the right. */
export async function Conversation({ messages, side }: { messages: Message[]; side: "parent" | "school" }) {
  const t = await getT();
  if (messages.length === 0) return <p className="text-sm text-ink-muted">{t("No messages yet.")}</p>;
  return (
    <ol className="flex flex-col gap-3" data-testid="conversation">
      {messages.map((m) => {
        const mine = m.fromParent === (side === "parent");
        return (
          <li key={m.id} className={cn("max-w-[85%] rounded-card px-4 py-3", mine ? "self-end bg-sky-from" : "self-start bg-surface shadow-card")}>
            <p className="text-xs text-ink-muted">
              <span className="font-semibold text-ink">{m.senderName}</span> · <time dateTime={m.createdAt}>{formatDateTime(m.createdAt, t.language)}</time>
            </p>
            <p className="mt-1 text-sm [overflow-wrap:anywhere] whitespace-pre-wrap text-ink">{m.body}</p>
          </li>
        );
      })}
    </ol>
  );
}
