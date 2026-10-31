import type { IncidentStatus } from "@/features/incidents/queries";

const LABEL: Record<IncidentStatus, string> = {
  draft: "Draft",
  submitted: "Awaiting review",
  rejected: "Changes requested",
  approved: "Shared with parents",
  withdrawn: "Withdrawn",
};
const TONE: Record<IncidentStatus, string> = {
  draft: "bg-slate-100 text-slate-700",
  submitted: "bg-amber-100 text-amber-800",
  rejected: "bg-red-100 text-red-800",
  approved: "bg-emerald-100 text-emerald-800",
  withdrawn: "bg-slate-200 text-slate-600",
};

export function statusLabel(status: IncidentStatus) {
  return LABEL[status];
}

export function IncidentStatusBadge({ status }: { status: IncidentStatus }) {
  return <span className={`inline-block rounded-full px-3 py-1 text-xs font-bold ${TONE[status]}`}>{LABEL[status]}</span>;
}
