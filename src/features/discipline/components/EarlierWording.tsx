import { Card } from "@/components/ui/card";
import type { IncidentVersion } from "@/features/discipline/queries";
import { formatDateTime } from "@/lib/format";

/** Staff only: what an incident report said each time it was sent back. Nothing when it never was. */
export function EarlierWording({ versions }: { versions: IncidentVersion[] }) {
  if (versions.length === 0) return null;
  return (
    <Card title="Earlier wording">
      <ul className="flex flex-col divide-y divide-line" data-testid="earlier-wording">
        {versions.map((v) => (
          <li key={v.id} className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0">
            <p className="text-sm text-ink-muted">
              Sent back{v.sentBackBy ? ` by ${v.sentBackBy}` : ""} on {formatDateTime(v.sentBackAt)}
            </p>
            <p className="font-semibold [overflow-wrap:anywhere] text-ink">{v.title}</p>
            <p className="text-sm [overflow-wrap:anywhere] whitespace-pre-wrap text-ink">{v.description}</p>
            <p className="text-sm text-ink-muted">{`Happened on ${formatDateTime(v.occurredAt)}, ${v.severity} severity.`}</p>
            <p className="text-sm [overflow-wrap:anywhere] whitespace-pre-wrap text-ink-muted">Note: {v.note}</p>
          </li>
        ))}
      </ul>
    </Card>
  );
}
