import type { IncidentDetail } from "@/features/incidents/queries";
import { cardClass } from "@/components/ui/form-styles";

const when = (iso: string) => new Date(iso).toLocaleString("en-ZA", { dateStyle: "medium", timeStyle: "short" });

/** Read-only staff view of an incident (includes internal fields — never render for parents). */
export function IncidentDetailView({ incident }: { incident: IncidentDetail }) {
  return (
    <div className="space-y-4">
      <section className={`${cardClass} space-y-3`}>
        <p className="text-xs uppercase tracking-wider text-on-surface-variant font-semibold">
          {incident.type} · {incident.severity} severity · {when(incident.occurred_at)}
        </p>
        <p className="whitespace-pre-wrap text-sm text-on-surface">{incident.description}</p>
        <p className="text-xs text-on-surface-variant">Reported by {incident.reporterName ?? "unknown"}</p>
      </section>
      {incident.parent_summary && incident.status === "approved" && (
        <section className={`${cardClass} space-y-2`}>
          <h2 className="font-headline font-bold text-base text-on-surface">Shared with parents</h2>
          <p className="whitespace-pre-wrap text-sm text-on-surface">{incident.parent_summary}</p>
        </section>
      )}
    </div>
  );
}
