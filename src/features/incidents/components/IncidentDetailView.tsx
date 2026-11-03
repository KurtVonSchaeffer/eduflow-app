import { CalendarDays, Gauge, Tag } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import type { IncidentDetail } from "@/features/incidents/queries";
import { formatDateTime } from "@/lib/format";

/** Read-only staff view of an incident (includes internal fields — never render for parents). */
export function IncidentDetailView({ incident }: { incident: IncidentDetail }) {
  return (
    <div className="flex flex-col gap-4">
      <Card title="What happened (staff only)">
        <div className="mb-4 flex flex-wrap gap-2">
          {incident.observationTypeLabel ? (
            <Chip icon={Tag}>{incident.observationTypeLabel}</Chip>
          ) : (
            <Chip icon={Tag} className="capitalize">{incident.type}</Chip>
          )}
          <Chip icon={Gauge} className="capitalize">{`${incident.severity} severity`}</Chip>
          <Chip icon={CalendarDays}>{formatDateTime(incident.occurred_at)}</Chip>
        </div>
        <p className="text-sm whitespace-pre-wrap text-ink">{incident.description}</p>
        <p className="mt-4 text-xs text-ink-muted">Reported by {incident.reporterName ?? "unknown"}</p>
      </Card>
      {incident.parent_summary && incident.status === "approved" && (
        <Card title="What parents see" className="bg-mint-from">
          <p className="text-sm whitespace-pre-wrap text-ink">{incident.parent_summary}</p>
        </Card>
      )}
    </div>
  );
}
