import { Card } from "@/components/ui/card";
import { formatSchoolDate } from "@/features/attendance/logic";
import { formatRand } from "@/features/fees/money";
import type { Fundraiser } from "@/features/fundraisers/queries";

/** Dashboard card for parents: the school's total only. Nothing when there are no fundraisers. */
export function ParentFundraisers({ fundraisers, today }: { fundraisers: Fundraiser[]; today: string }) {
  if (fundraisers.length === 0) return null;
  return (
    <Card title="School fundraisers">
      <ul className="flex flex-col divide-y divide-line" data-testid="parent-fundraisers">
        {fundraisers.map((f) => {
          const ended = f.lastDay < today;
          return (
            <li key={f.id} className="flex flex-col gap-1 py-4 first:pt-0 last:pb-0">
              <p className="font-semibold [overflow-wrap:anywhere] text-ink">{f.name}</p>
              <p className="text-sm text-ink">{`The school has raised ${formatRand(f.totalCents)}. The goal is ${formatRand(f.goalCents)}.`}</p>
              <p className="text-sm text-ink-muted">{`${ended ? "Ended" : "Last day:"} ${formatSchoolDate(f.lastDay)}`}</p>
              {!ended && (
                <p className="text-sm [overflow-wrap:anywhere] whitespace-pre-wrap text-ink">
                  <span className="font-semibold">How to pay: </span>
                  {f.howToPay}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
