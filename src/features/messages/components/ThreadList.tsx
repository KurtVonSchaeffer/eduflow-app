import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import type { Thread } from "@/features/messages/queries";
import { formatDate } from "@/lib/format";

/** One row per conversation. `nameOf` is the line people look for: the child, or the parent. */
export function ThreadList({ threads, hrefOf, nameOf }: { threads: Thread[]; hrefOf: (t: Thread) => string; nameOf: (t: Thread) => string }) {
  return (
    <ul className="flex flex-col gap-2" data-testid="thread-list">
      {threads.map((t) => (
        <li key={`${t.studentId}-${t.parentId}`}>
          <Link
            href={hrefOf(t)}
            className="flex items-center gap-3 rounded-card bg-surface p-3 pr-4 shadow-card transition duration-150 hover:-translate-y-0.5 active:scale-[0.99]"
          >
            <Avatar name={nameOf(t)} />
            <span className="min-w-0 flex-1">
              <span className="block font-medium [overflow-wrap:anywhere] text-ink">{nameOf(t)}</span>
              <span className="block truncate text-sm text-ink-muted">{t.lastBody ?? "No messages yet"}</span>
            </span>
            <span className="flex shrink-0 flex-col items-end gap-1 text-xs text-ink-muted">
              {t.lastAt && <time dateTime={t.lastAt}>{formatDate(t.lastAt)}</time>}
              {t.unread > 0 && <span className="rounded-full bg-ink px-2 py-0.5 font-bold text-white">{t.unread} new</span>}
            </span>
            <ChevronRight aria-hidden className="size-4 shrink-0 text-ink-muted" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
