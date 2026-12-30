import { Card } from "@/components/ui/card";
import { formatSchoolDate } from "@/features/attendance/logic";
import { formatRand } from "@/features/fees/money";
import type { Fundraiser } from "@/features/fundraisers/queries";
import { getT } from "@/lib/i18n/server";

/** Dashboard card for parents: the school's total only. Nothing when there are no fundraisers. */
export async function ParentFundraisers({ fundraisers, today }: { fundraisers: Fundraiser[]; today: string }) {
  if (fundraisers.length === 0) return null;
  const t = await getT();
  return (
    <Card title={t("School fundraisers")}>
      <ul className="flex flex-col divide-y divide-line" data-testid="parent-fundraisers">
        {fundraisers.map((f) => {
          const ended = f.lastDay < today;
          return (
            <li key={f.id} className="flex flex-col gap-1 py-4 first:pt-0 last:pb-0">
              <p className="font-semibold [overflow-wrap:anywhere] text-ink">{f.name}</p>
              <p className="text-sm text-ink">{t("The school has raised {amount}. The goal is {goal}.", { amount: formatRand(f.totalCents), goal: formatRand(f.goalCents) })}</p>
              <p className="text-sm text-ink-muted">{t(ended ? "Ended {date}" : "Last day: {date}", { date: formatSchoolDate(f.lastDay, t.language) })}</p>
              {!ended && (
                <p className="text-sm [overflow-wrap:anywhere] whitespace-pre-wrap text-ink">
                  <span className="font-semibold">{t("How to pay")}: </span>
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
