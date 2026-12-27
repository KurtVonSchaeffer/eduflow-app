import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import type { Thread } from "@/features/messages/queries";
import { formatDate } from "@/lib/format";
import { getT } from "@/lib/i18n/server";

/** One row per conversation. `nameOf` is the line people look for: the child, or the parent. */
export async function ThreadList({ threads, hrefOf, nameOf }: { threads: Thread[]; hrefOf: (t: Thread) => string; nameOf: (t: Thread) => string }) {
  const t = await getT();
  return (
    <ul className="flex flex-col gap-2" data-testid="thread-list">
      {threads.map((thread) => (
        <li key={`${thread.studentId}-${thread.parentId}`}>
          <Link
            href={hrefOf(thread)}
            className="flex items-center gap-3 rounded-card bg-surface p-3 pr-4 shadow-card transition duration-150 hover:-translate-y-0.5 active:scale-[0.99]"
          >
            <Avatar name={nameOf(thread)} />
            <span className="min-w-0 flex-1">
              <span className="block font-medium [overflow-wrap:anywhere] text-ink">{nameOf(thread)}</span>
              <span className="block truncate text-sm text-ink-muted">{thread.lastBody ?? t("No messages yet")}</span>
            </span>
            <span className="flex shrink-0 flex-col items-end gap-1 text-xs text-ink-muted">
              {thread.lastAt && <time dateTime={thread.lastAt}>{formatDate(thread.lastAt, t.language)}</time>}
              {thread.unread > 0 && <span className="rounded-full bg-ink px-2 py-0.5 font-bold text-white">{t("{count} new", { count: thread.unread })}</span>}
            </span>
            <ChevronRight aria-hidden className="size-4 shrink-0 text-ink-muted" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
