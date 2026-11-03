import { Chip } from "@/components/ui/chip";
import type { IncidentStatus } from "@/features/incidents/queries";

const LABEL: Record<IncidentStatus, string> = {
  draft: "Draft",
  submitted: "Awaiting review",
  rejected: "Changes requested",
  approved: "Shared with parents",
  withdrawn: "Withdrawn",
};
const TONE = {
  draft: "neutral",
  submitted: "sky",
  rejected: "rose",
  approved: "mint",
  withdrawn: "neutral",
} as const satisfies Record<IncidentStatus, string>;

export function statusLabel(status: IncidentStatus) {
  return LABEL[status];
}

export function IncidentStatusBadge({ status }: { status: IncidentStatus }) {
  return <Chip tone={TONE[status]}>{LABEL[status]}</Chip>;
}
