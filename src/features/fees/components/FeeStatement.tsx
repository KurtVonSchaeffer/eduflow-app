import { formatSchoolDate, sastToday } from "@/features/attendance/logic";
import { balanceLabel, formatRand } from "@/features/fees/money";
import type { FeeEntry } from "@/features/fees/queries";
import { cn } from "@/lib/cn";
import { RemoveFeeButton } from "./RemoveFeeButton";
import { getT } from "@/lib/i18n/server";

/** A learner's balance and every line behind it, newest first. Payments show as minus amounts. */
export async function FeeStatement({ entries, removable = false }: { entries: FeeEntry[]; removable?: boolean }) {
  const t = await getT();
  const balance = entries.reduce((sum, e) => sum + e.amountCents, 0);
  const today = sastToday(new Date());
  // Payments cover fees with a due date first, earliest first, so the latest of those are the last to be paid.
  const dated = entries.filter((e) => e.dueDate !== null);
  const datedOpen = dated.reduce((sum, e) => sum + e.amountCents, 0) + entries.reduce((sum, e) => sum + Math.min(e.amountCents, 0), 0);
  const notDueYet = datedOpen > 0 && dated.some((e) => e.dueDate !== null && e.dueDate > today);
  return (
    <div className="flex flex-col gap-3" data-testid="fee-statement">
      <p className="font-headline text-2xl font-extrabold text-ink tabular-nums" data-testid="fee-balance">{balanceLabel(balance, t)}</p>
      {notDueYet && <p className="text-sm text-ink-muted">{t("This includes fees that are not due yet.")}</p>}
      <ul className="flex flex-col divide-y divide-line">
        {entries.map((e) => (
          <li key={e.id} className="flex min-h-12 items-center justify-between gap-3 py-2">
            <span className="min-w-0">
              <span className="block text-sm font-medium [overflow-wrap:anywhere] text-ink">{e.description}</span>
              <span className="block text-xs text-ink-muted">{formatSchoolDate(e.date, t.language) + (e.dueDate ? t(" · Due {date}", { date: formatSchoolDate(e.dueDate, t.language) }) : "")}</span>
            </span>
            <span className="flex shrink-0 items-center gap-1">
              <span className={cn("text-sm font-semibold tabular-nums", e.amountCents < 0 ? "text-success" : "text-ink")}>{formatRand(e.amountCents)}</span>
              {removable && <RemoveFeeButton kind="entry" id={e.id} name={e.description} />}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
