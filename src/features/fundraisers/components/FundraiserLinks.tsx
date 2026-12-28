import Link from "next/link";
import { Card } from "@/components/ui/card";
import { formatSchoolDate } from "@/features/attendance/logic";
import { formatRand } from "@/features/fees/money";
import type { Fundraiser } from "@/features/fundraisers/queries";

/** Staff: the school's fundraisers, each opening `<href>/<id>`. */
export function FundraiserLinks({ fundraisers, href }: { fundraisers: Fundraiser[]; href: string }) {
  return (
    <Card title="Fundraisers">
      <ul className="flex flex-col divide-y divide-line" data-testid="fundraiser-links">
        {fundraisers.map((f) => (
          <li key={f.id}>
            <Link href={`${href}/${f.id}`} className="flex min-h-14 flex-wrap items-center justify-between gap-x-3 gap-y-1 py-3 hover:underline">
              <span className="min-w-0">
                <span className="block font-semibold [overflow-wrap:anywhere] text-ink">{f.name}</span>
                <span className="text-sm text-ink-muted">Last day: {formatSchoolDate(f.lastDay)}</span>
              </span>
              <span className="text-sm text-ink tabular-nums">{`${formatRand(f.totalCents)} of ${formatRand(f.goalCents)}`}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
