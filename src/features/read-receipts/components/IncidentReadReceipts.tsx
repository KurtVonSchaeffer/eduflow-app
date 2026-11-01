import { Check, Clock } from "lucide-react";
import { Card } from "@/components/ui/card";
import { formatDateTime } from "@/lib/format";
import { readByLabel, type ParentRead } from "../logic";

/** Admin incident detail: which linked parents have opened an approved update, and when. */
export function IncidentReadReceipts({ reads }: { reads: ParentRead[] }) {
  return (
    <Card title="Read by parents">
      <p className="font-headline text-lg font-extrabold text-ink" data-testid="incident-read-by">
        {readByLabel(reads)}
      </p>
      {reads.length > 0 && (
        <ul className="mt-3 flex flex-col divide-y divide-line">
          {reads.map((r) => (
            <li key={r.parentId} className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2">
              <span className="min-w-0 font-semibold break-words text-ink">{r.fullName}</span>
              {r.readAt ? (
                <span className="inline-flex items-center gap-1.5 text-sm text-ink-muted">
                  <Check aria-hidden className="size-4 text-success" />
                  <time dateTime={r.readAt}>Read {formatDateTime(r.readAt)}</time>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-sm text-ink-muted">
                  <Clock aria-hidden className="size-4" />
                  Not read yet
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
