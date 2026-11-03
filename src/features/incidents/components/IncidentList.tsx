import { ArrowUpRight, BookOpen, Circle, HeartPulse, MessageCircleWarning, Star, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/ui/empty-state";
import type { IncidentRow } from "@/features/incidents/queries";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format";
import { IncidentStatusBadge } from "./IncidentStatusBadge";

const TYPE_LOOK: Record<IncidentRow["type"], { icon: LucideIcon; className: string }> = {
  positive: { icon: Star, className: "bg-mint-from text-mint-ink" },
  academic: { icon: BookOpen, className: "bg-sky-from text-sky-ink" },
  behavioural: { icon: MessageCircleWarning, className: "bg-peach-from text-peach-ink" },
  health: { icon: HeartPulse, className: "bg-rose-from text-rose-ink" },
  other: { icon: Circle, className: "bg-lavender-from text-lavender-ink" },
};

export function IncidentList({ incidents, hrefBase, emptyText }: { incidents: IncidentRow[]; hrefBase: string; emptyText: string }) {
  if (incidents.length === 0) return <EmptyState illustration="clipboard" title={emptyText} />;
  return (
    <ul className="flex flex-col gap-3">
      {incidents.map((i) => {
        const { icon: Icon, className } = TYPE_LOOK[i.type] ?? TYPE_LOOK.other;
        return (
        <li key={i.id}>
          <Link
            href={`${hrefBase}/${i.id}`}
            className="group flex items-center gap-4 rounded-card bg-surface p-4 shadow-card transition duration-150 hover:-translate-y-0.5 active:scale-[0.99] sm:p-5"
          >
            <span aria-hidden className={cn("inline-flex size-12 shrink-0 items-center justify-center rounded-full", className)}>
              <Icon className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 font-semibold break-words text-ink" title={i.title}>{i.title}</p>
              <p className="mt-0.5 truncate text-xs text-ink-muted" title={i.studentName}>
                {i.studentName} · {formatDateTime(i.occurred_at)}
              </p>
              <div className="mt-2 sm:hidden"><IncidentStatusBadge status={i.status} /></div>
            </div>
            <div className="hidden shrink-0 sm:block"><IncidentStatusBadge status={i.status} /></div>
            <span aria-hidden className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-muted text-ink transition duration-150 group-hover:rotate-45 group-hover:bg-ink group-hover:text-white">
              <ArrowUpRight className="size-4" />
            </span>
          </Link>
        </li>
        );
      })}
    </ul>
  );
}
