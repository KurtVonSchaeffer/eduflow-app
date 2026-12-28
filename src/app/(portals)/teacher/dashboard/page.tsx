import { ArrowUpRight, CalendarCheck, FolderOpen, NotebookPen } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { GradientCard } from "@/components/ui/gradient-card";
import { StatCard } from "@/components/ui/stat-card";
import { gradientBg } from "@/components/ui/tone-classes";
import { LatestAnnouncements } from "@/features/announcements/components/LatestAnnouncements";
import { listAnnouncements } from "@/features/announcements/queries";
import { ComingUp } from "@/features/calendar/components/ComingUp";
import { markAnnouncementsRead } from "@/features/read-receipts/queries";
import { listMyClasses } from "@/features/classes/queries";
import { IncidentList } from "@/features/incidents/components/IncidentList";
import { listTeacherIncidents } from "@/features/incidents/queries";
import { sastToday } from "@/features/attendance/logic";
import { takenClassIds } from "@/features/attendance/queries";
import { cn } from "@/lib/cn";
import { plural } from "@/lib/format";
import type { Tone } from "@/styles/tokens";

const CLASS_TONES: Tone[] = ["lavender", "sky", "mint", "peach"];

export default async function TeacherDashboard() {
  const [classes, incidents, rejected, announcements] = await Promise.all([
    listMyClasses(),
    listTeacherIncidents("all"),
    listTeacherIncidents("rejected"),
    listAnnouncements({ limit: 3, pinnedFirst: true }),
  ]);
  await markAnnouncementsRead(announcements.map((a) => a.id)); // shown in full here, so seen (spec §4)
  const today = sastToday(new Date());
  const taken = await takenClassIds(classes.map((c) => c.id), today);
  const registersDue = classes.filter((c) => c.studentCount > 0 && !taken.has(c.id));

  return (
    <div className="rise-stagger flex flex-col gap-8">
      <h1 className="sr-only">Teacher dashboard</h1>
      <LatestAnnouncements announcements={announcements} href="/teacher/announcements" />
      {rejected.length > 0 ? (
        <GradientCard
          tone="rose"
          eyebrow="Needs your attention"
          title={`${rejected.length} ${rejected.length === 1 ? "entry" : "entries"} sent back for changes`}
          illustration="bell"
          action={
            <Button asChild size="sm">
              <Link href="/teacher/incidents?status=rejected">Review changes</Link>
            </Button>
          }
        />
      ) : (
        <GradientCard
          tone="mint"
          eyebrow="Today"
          title="All caught up"
          illustration="check"
          action={
            classes.length > 0 && (
              <Button asChild size="sm">
                <Link href="/teacher/incidents/new">
                  <NotebookPen aria-hidden className="size-4" />
                  Log an observation
                </Link>
              </Button>
            )
          }
        />
      )}

      {registersDue.length > 0 && (
        <section className="flex flex-col gap-3 rounded-card bg-surface p-5 shadow-card sm:p-6" data-testid="registers-due">
          <div className="flex items-center gap-3">
            <span aria-hidden className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-peach-from text-peach-ink">
              <CalendarCheck className="size-5" />
            </span>
            <h2 className="font-headline text-lg font-extrabold text-ink">Register not taken</h2>
          </div>
          <ul className="flex flex-col gap-2">
            {registersDue.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2">
                <span className="min-w-0 truncate font-medium text-ink" title={c.name}>{c.name}</span>
                <Button asChild size="md" variant="soft">
                  <Link href={`/teacher/classes/${c.id}/register`} aria-label={`Take register for ${c.name}`}>Take register</Link>
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ComingUp href="/teacher/calendar" />

      {classes.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          <StatCard tone="sky" label="Learners" value={classes.reduce((n, c) => n + c.studentCount, 0)} />
          <StatCard tone={rejected.length > 0 ? "rose" : "peach"} label="Sent back" value={rejected.length} href="/teacher/incidents?status=rejected" />
        </div>
      )}

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-headline text-xl font-extrabold text-ink">My classes</h2>
          <Button asChild variant="soft" size="sm">
            <Link href="/teacher/plans">
              <FolderOpen aria-hidden className="size-4" />
              Learning plans
            </Link>
          </Button>
        </div>
        {classes.length === 0 ? (
          <EmptyState illustration="folder" title="No classes yet" body="Ask your school office to add you to a class." />
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {classes.map((c, i) => (
              <li key={c.id}>
                <Link href={`/teacher/classes/${c.id}`} className={cn("group flex min-h-32 flex-col justify-between gap-4 rounded-card p-5 transition duration-150 hover:-translate-y-0.5 hover:shadow-card active:scale-[0.99]", gradientBg[CLASS_TONES[i % CLASS_TONES.length]])}>
                  <span className="flex items-start justify-between gap-3">
                    <span className="min-w-0 font-headline text-xl leading-tight font-extrabold break-words text-ink">{c.name}</span>
                    <span aria-hidden className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-ink text-white transition-transform duration-150 group-hover:rotate-45">
                      <ArrowUpRight className="size-4" />
                    </span>
                  </span>
                  <span className="w-fit rounded-full bg-surface/70 px-3 py-1 text-xs font-semibold text-ink">{plural(c.studentCount, "student")}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {classes.length > 0 && (
        <section className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-headline text-xl font-extrabold text-ink">My recent incidents</h2>
            <div className="flex gap-2">
              <Button asChild variant="ghost" size="sm">
                <Link href="/teacher/incidents">See all</Link>
              </Button>
              <Button asChild variant="soft" size="sm">
                <Link href="/teacher/incidents/new">Log incident</Link>
              </Button>
            </div>
          </div>
          <IncidentList incidents={incidents.slice(0, 5)} hrefBase="/teacher/incidents" emptyText="You haven't logged any incidents yet." />
        </section>
      )}

    </div>
  );
}
