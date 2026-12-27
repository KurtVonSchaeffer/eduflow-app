import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { sastToday } from "@/features/attendance/logic";
import { listClasses } from "@/features/classes/queries";
import { TermTabs } from "@/features/marks/components/TermTabs";
import { termFrom, termOf } from "@/features/marks/logic";
import { listReleasedClassIds } from "@/features/marks/queries";
import { requireRole } from "@/lib/auth";

export default async function AdminReportsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireRole("admin");
  const term = termFrom((await searchParams).term, termOf(sastToday(new Date())));
  const classes = await listClasses();
  const released = await listReleasedClassIds(classes.map((c) => c.id), term);
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <PageHeader title="Report cards" subtitle="Teachers enter marks and comments. Check a class here, then release its reports to parents." />
      <TermTabs term={term} href="/admin/reports" />
      {classes.length === 0 ? (
        <EmptyState illustration="folder" title="No classes yet" body="Add classes under Classes first." />
      ) : (
        <Card title={`Term ${term}`}>
          <ul className="flex flex-col divide-y divide-line">
            {classes.map((c) => (
              <li key={c.id}>
                <Link href={`/admin/reports/${c.id}?term=${term}`} className="flex min-h-14 items-center gap-3 py-3 hover:underline">
                  <span className="min-w-0 flex-1 truncate font-semibold text-ink" title={c.name}>{c.name}</span>
                  {released.has(c.id) ? <Chip tone="success">Released</Chip> : <Chip>Not released</Chip>}
                  <ChevronRight aria-hidden className="size-5 shrink-0 text-ink-muted" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
