import Link from "next/link";
import { Card } from "@/components/ui/card";
import { formatSchoolDate } from "@/features/attendance/logic";
import type { listSlips } from "@/features/permission-slips/queries";

/** Staff: slips, each opening `<href>/<id>`. */
export function SlipLinks({ slips, href }: { slips: Awaited<ReturnType<typeof listSlips>>; href: string }) {
  return (
    <Card title="Permission slips">
      <ul className="flex flex-col divide-y divide-line" data-testid="slip-links">
        {slips.map((s) => (
          <li key={s.id}>
            <Link href={`${href}/${s.id}`} className="flex min-h-14 flex-wrap items-center justify-between gap-x-3 gap-y-1 py-3 hover:underline">
              <span className="min-w-0">
                <span className="block font-semibold [overflow-wrap:anywhere] text-ink">{s.title}</span>
                <span className="text-sm text-ink-muted">{`${s.forWhom}, ${formatSchoolDate(s.onDate)}`}</span>
              </span>
              {s.waiting !== null && <span className="text-sm text-ink">{s.waiting === 0 ? "Everyone answered" : `${s.waiting} not answered`}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
