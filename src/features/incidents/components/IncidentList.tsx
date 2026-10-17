import Link from "next/link";
import type { IncidentRow } from "@/features/incidents/queries";
import { IncidentStatusBadge } from "./IncidentStatusBadge";

export function IncidentList({ incidents, hrefBase, emptyText }: { incidents: IncidentRow[]; hrefBase: string; emptyText: string }) {
  if (incidents.length === 0) return <p className="text-sm text-on-surface-variant">{emptyText}</p>;
  return (
    <ul className="divide-y divide-outline-variant/10 bg-surface-container-lowest rounded-xl border border-outline-variant/10">
      {incidents.map((i) => (
        <li key={i.id}>
          <Link href={`${hrefBase}/${i.id}`} className="flex items-center justify-between gap-4 p-4 hover:bg-surface-container-low">
            <div className="min-w-0">
              <p className="font-semibold text-on-surface truncate">{i.title}</p>
              <p className="text-xs text-on-surface-variant">
                {i.studentName} · {new Date(i.occurred_at).toLocaleString("en-ZA", { dateStyle: "medium", timeStyle: "short" })}
              </p>
            </div>
            <IncidentStatusBadge status={i.status} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
