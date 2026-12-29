import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatSchoolDate } from "@/features/attendance/logic";
import { formatRand } from "@/features/fees/money";
import type { FeeDue } from "@/features/fees/queries";
import { getT } from "@/lib/i18n/server";

/** Dashboard card for parents: what is overdue or due soon for each child. Nothing when there is neither. */
export async function FeesDue({ due }: { due: FeeDue[] }) {
  if (due.length === 0) return null;
  const t = await getT();
  return (
    <Card title={t("School fees")}>
      <ul className="flex flex-col divide-y divide-line" data-testid="fees-due">
        {due.map((d) => (
          <li key={d.studentId} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 text-sm [overflow-wrap:anywhere] text-ink">
              {d.overdueCents > 0 && <p className="font-semibold">{t("{amount} is overdue for {name}.", { amount: formatRand(d.overdueCents), name: d.firstName })}</p>}
              {d.next && <p>{t("{amount} is due for {name} by {date}.", { amount: formatRand(d.next.cents), name: d.firstName, date: formatSchoolDate(d.next.date, t.language) })}</p>}
            </div>
            <Button asChild variant="soft" className="shrink-0 self-start">
              <Link href={`/parent/children/${d.studentId}#fees`}>
                {t("See how to pay")}{" "}
                <span className="sr-only">{t("for {name}", { name: d.firstName })}</span>
              </Link>
            </Button>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-xs text-ink-muted">{t("Already paid? It can take the school a few days to record it.")}</p>
    </Card>
  );
}
