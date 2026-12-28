import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { formatFileSize } from "@/features/attachments/rules";
import { formatGrade } from "@/features/classes/grade";
import type { Plan } from "@/features/plans/queries";
import { planType, termLabel } from "@/features/plans/rules";
import { PlanActions } from "./PlanActions";

/** Learning plans the caller can open. `removeAny`: admins can remove shared plans too. */
export function PlanList({ plans, myId, removeAny }: { plans: Plan[]; myId: string; removeAny: boolean }) {
  return (
    <Card>
      <ul className="flex flex-col divide-y divide-line" data-testid="plans">
        {plans.map((p) => {
          const mine = p.ownerId === myId;
          return (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-0 last:pb-0">
              <div className="min-w-0 flex-1 basis-64">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-semibold [overflow-wrap:anywhere] text-ink">{p.title}</h2>
                  {mine && <Chip tone={p.shared ? "mint" : "neutral"}>{p.shared ? "Shared" : "Only you"}</Chip>}
                </div>
                <p className="text-sm [overflow-wrap:anywhere] text-ink">{`${p.subject}, ${formatGrade(p.grade)}, ${termLabel(p.term)} ${p.year}`}</p>
                <p className="text-sm text-ink-muted">
                  {`${mine ? "Added by you" : `Shared by ${p.ownerName ?? "a former colleague"}`}. ${planType(p.mimeType).label}, ${formatFileSize(p.sizeBytes)}.`}
                </p>
              </div>
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <Button asChild variant="soft" size="sm">
                  {/* A plain link: a file download, not a client-side navigation. */}
                  <a href={`/plans/${p.id}`} aria-label={`Download ${p.title}`}>
                    <Download aria-hidden className="size-4" />
                    Download
                  </a>
                </Button>
                {(mine || removeAny) && <PlanActions id={p.id} title={p.title} shared={p.shared} mine={mine} />}
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
