import { CalendarDays, ChevronRight, Download } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, Input, Select } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { listReportedAway } from "@/features/absences/queries";
import { formatGrade } from "@/features/classes/grade";
import { formatSchoolDate, registerDate, sastToday } from "@/features/attendance/logic";
import { listAttendanceOverview } from "@/features/attendance/queries";
import { requireRole } from "@/lib/auth";
import { plural } from "@/lib/format";

export default async function AdminAttendancePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireRole("admin");
  const query = await searchParams;
  const today = sastToday(new Date());
  const date = registerDate(query.date, today);
  const [classes, away] = await Promise.all([listAttendanceOverview(date), listReportedAway(date)]);
  const taken = classes.filter((c) => c.taken).length;
  const absent = classes.reduce((n, c) => n + c.counts.absent, 0);
  const late = classes.reduce((n, c) => n + c.counts.late, 0);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Attendance" subtitle={date === today ? `Today, ${formatSchoolDate(date)}` : formatSchoolDate(date)} />

      <form action="/admin/attendance" method="get" className="flex flex-wrap items-end gap-2" aria-label="Choose a date">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:max-w-56">
          <label htmlFor="attendance-date" className="text-sm font-semibold text-ink">Date</label>
          <Input id="attendance-date" type="date" name="date" defaultValue={date} max={today} className="bg-surface shadow-card" />
        </div>
        <Button type="submit" variant="soft">
          <CalendarDays aria-hidden className="size-4" />
          Show
        </Button>
      </form>

      {classes.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
          <StatCard tone="mint" label="Registers taken" value={`${taken}/${classes.length}`} testId="registers-taken" />
          <StatCard tone="rose" label="Absent" value={absent} testId="total-absent" />
          <StatCard tone="peach" label="Late" value={late} testId="total-late" />
        </div>
      )}

      {away.length > 0 && (
        <Card title="Reported away by parents">
          <ul className="flex flex-col divide-y divide-line" data-testid="reported-away">
            {away.map((a) => (
              <li key={a.id} className="py-3 first:pt-0 last:pb-0">
                <p className="font-semibold text-ink">{a.className ? `${a.name}, ${a.className}` : a.name}</p>
                {a.reason && <p className="text-sm [overflow-wrap:anywhere] text-ink-muted">{a.reason}</p>}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="font-headline text-xl font-extrabold text-ink">Classes</h2>
        {classes.length === 0 ? (
          <EmptyState illustration="folder" title="No classes yet" body="Add classes under Classes to start taking registers." />
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {classes.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/admin/attendance/${c.id}?date=${date}`}
                  data-testid={`attendance-class-${c.id}`}
                  className="flex min-h-24 items-center gap-3 rounded-card bg-surface p-4 shadow-card transition duration-150 hover:-translate-y-0.5 active:scale-[0.99]"
                >
                  <span className="flex min-w-0 flex-1 flex-col gap-2">
                    <span className="truncate font-headline text-lg font-extrabold text-ink" title={c.name}>{c.name}</span>
                    <span className="flex flex-wrap gap-1.5">
                      {c.taken ? <Chip tone="success">Taken</Chip> : <Chip tone="danger">Not taken</Chip>}
                      {c.grade !== null && <Chip>{formatGrade(c.grade)}</Chip>}
                      <Chip>{plural(c.learnerCount, "learner")}</Chip>
                    </span>
                    {c.taken && (
                      <span className="text-sm text-ink-muted" data-testid={`attendance-counts-${c.id}`}>
                        {`Present ${c.counts.present} · Absent ${c.counts.absent} · Late ${c.counts.late}${c.counts.excused ? ` · Excused ${c.counts.excused}` : ""}`}
                      </span>
                    )}
                  </span>
                  <ChevronRight aria-hidden className="size-5 shrink-0 text-ink-muted" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Card title="Export to CSV">
        <form action="/admin/attendance/export" method="get" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Field label="From">
            <Input type="date" name="from" defaultValue={date} max={today} required />
          </Field>
          <Field label="To">
            <Input type="date" name="to" defaultValue={date} max={today} required />
          </Field>
          <Field label="Class">
            <Select name="classId" defaultValue="">
              <option value="">All classes</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </Select>
          </Field>
          <div className="sm:col-span-3">
            <p className="mb-3 text-xs text-ink-muted">Up to 20,000 rows. Each export is recorded in the audit log.</p>
            <Button type="submit" variant="soft">
              <Download aria-hidden className="size-4" />
              Download CSV
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
