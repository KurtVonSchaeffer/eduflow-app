import Link from "next/link";
import { Card } from "@/components/ui/card";
import { FilterTabs } from "@/components/ui/filter-tabs";
import { PageHeader } from "@/components/ui/page-header";
import { listAudienceOptions } from "@/features/announcements/queries";
import { formatSchoolDate, sastToday } from "@/features/attendance/logic";
import { formatGrade } from "@/features/classes/grade";
import { FeeDatesForm } from "@/features/fees/components/FeeDatesForm";
import { FeeItemForm } from "@/features/fees/components/FeeItemForm";
import { ChargeStructureButton, RemoveFeeItemButton } from "@/features/fees/components/FeeStructureButtons";
import { formatRand } from "@/features/fees/money";
import { countLearnersWithoutGrade, getFeeStructure } from "@/features/fees/structure-queries";
import { requireRole } from "@/lib/auth";
import { plural } from "@/lib/format";

// Charging a whole school emails its parents a few a second after the save (see send-contact-alerts.ts).
export const maxDuration = 300;

export default async function FeeStructurePage({ searchParams }: { searchParams: Promise<{ year?: string | string[] }> }) {
  await requireRole("admin");
  const thisYear = Number(sastToday(new Date()).slice(0, 4));
  const year = (await searchParams).year === String(thisYear + 1) ? thisYear + 1 : thisYear;
  const [structure, options, withoutGrade] = await Promise.all([getFeeStructure(year), listAudienceOptions(), countLearnersWithoutGrade()]);
  const items = structure?.items ?? [];
  const charged = items.some((i) => i.charged > 0);
  const total = items.reduce((sum, i) => sum + i.toCharge * i.eachCents, 0);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Fee structure" subtitle="Set what a year costs and when it is paid, then charge everyone in one go." backHref="/admin/fees" />
      <FilterTabs
        label="Year"
        items={[thisYear, thisYear + 1].map((y) => ({ href: `/admin/fees/structure?year=${y}`, label: String(y), active: y === year }))}
      />
      <Card title="1. When fees are due">
        <div className="flex flex-col gap-4">
          {structure && <p className="text-sm text-ink" data-testid="fee-dates">{structure.dueDates.map(formatSchoolDate).join(" · ")}</p>}
          {charged ? (
            <p className="text-sm text-ink-muted">These can&apos;t change now that fees have been charged.</p>
          ) : (
            <FeeDatesForm key={year} year={year} saved={structure !== null} />
          )}
        </div>
      </Card>
      {structure && (
        <Card title={`2. Fees for ${year}`}>
          <div className="flex flex-col gap-6">
            {items.length > 0 && (
              <ul className="flex flex-col divide-y divide-line" data-testid="fee-items">
                {items.map((i) => {
                  const who = formatGrade(i.grade) ?? "Whole school";
                  return (
                    <li key={i.id} className="flex min-h-12 items-center justify-between gap-3 py-2">
                      <span className="min-w-0">
                        <span className="block text-sm font-medium [overflow-wrap:anywhere] text-ink">{`${i.description}: ${who}`}</span>
                        <span className="block text-xs text-ink-muted">
                          {[
                            i.inParts && structure.dueDates.length > 1 ? `Split over ${structure.dueDates.length} payments` : "One payment",
                            i.charged > 0 && `Charged to ${plural(i.charged, "learner")}`,
                            i.toCharge > 0 && `${plural(i.toCharge, "learner")} to charge${i.eachCents === i.amountCents ? "" : ` ${formatRand(i.eachCents)}, for the payments still to come`}`,
                          ].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1">
                        <span className="text-sm font-semibold text-ink tabular-nums">{formatRand(i.amountCents)}</span>
                        {i.charged === 0 && <RemoveFeeItemButton id={i.id} name={`${i.description}: ${who}`} />}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
            <FeeItemForm key={structure.id} structureId={structure.id} grades={options.grades} payments={structure.dueDates.length} />
          </div>
        </Card>
      )}
      {structure && items.length > 0 && (
        <Card title="3. Charge learners">
          <div className="flex flex-col gap-4 text-sm text-ink">
            {total === 0 ? (
              <p>Every learner has these fees. When someone joins, come back here to charge them for the payments still to come.</p>
            ) : (
              <>
                {year > thisYear && (
                  <p className="font-semibold">
                    Learners are charged for the grade they are in today. <Link href="/admin/rollover" className="underline underline-offset-4">Move classes to the new year</Link> first.
                  </p>
                )}
                {withoutGrade > 0 && items.some((i) => i.grade !== null) && (
                  <p>{`${plural(withoutGrade, "learner")} without a grade won't be charged a grade's fees. Put them in a class first.`}</p>
                )}
                <p>{`${formatRand(total)} will be charged. Add discounts afterwards on the learner's page.`}</p>
                <ChargeStructureButton id={structure.id} year={year} total={formatRand(total)} />
              </>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}
