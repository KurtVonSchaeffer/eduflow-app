import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/ui/empty-state";
import type { IncidentRow } from "@/features/incidents/queries";
import { formatDateTime } from "@/lib/format";
import { IncidentStatusBadge } from "./IncidentStatusBadge";

export function IncidentList({ incidents, hrefBase, emptyText }: { incidents: IncidentRow[]; hrefBase: string; emptyText: string }) {
  if (incidents.length === 0) return <EmptyState illustration="clipboard" title={emptyText} />;
  return (
    <ul className="flex flex-col gap-3">
      {incidents.map((i) => (
        <li key={i.id}>
          <Link
            href={`${hrefBase}/${i.id}`}
            className="flex items-center gap-4 rounded-card bg-surface p-4 shadow-card transition duration-150 hover:-translate-y-0.5 active:scale-[0.99] sm:p-5"
          >
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 font-semibold break-words text-ink" title={i.title}>{i.title}</p>
              <p className="mt-0.5 truncate text-xs text-ink-muted" title={i.studentName}>
                {i.studentName} · {formatDateTime(i.occurred_at)}
              </p>
              <div className="mt-2 sm:hidden"><IncidentStatusBadge status={i.status} /></div>
            </div>
            <div className="hidden shrink-0 sm:block"><IncidentStatusBadge status={i.status} /></div>
            <ChevronRight aria-hidden className="size-4 shrink-0 text-ink-muted" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
