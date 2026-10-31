import { ChevronRight, NotebookPen, Users } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { GradientCard } from "@/components/ui/gradient-card";
import { listMyClasses } from "@/features/classes/queries";
import { IncidentList } from "@/features/incidents/components/IncidentList";
import { listTeacherIncidents } from "@/features/incidents/queries";
import { plural } from "@/lib/format";

export default async function TeacherDashboard() {
  const [classes, incidents, rejected] = await Promise.all([
    listMyClasses(),
    listTeacherIncidents("all"),
    listTeacherIncidents("rejected"),
  ]);

  return (
    <div className="flex flex-col gap-8">
      <h1 className="sr-only">Teacher dashboard</h1>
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

      <section className="flex flex-col gap-3">
        <h2 className="font-headline text-lg font-bold text-ink">My classes</h2>
        {classes.length === 0 ? (
          <EmptyState illustration="folder" title="No classes yet" body="Ask your school office to add you to a class." />
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {classes.map((c) => (
              <li key={c.id}>
                <Link href={`/teacher/classes/${c.id}`} className="flex items-center gap-4 rounded-card bg-surface p-5 shadow-card transition duration-150 hover:-translate-y-0.5 active:scale-[0.99]">
                  <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-lavender-from text-lavender-ink">
                    <Users aria-hidden className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-ink">{c.name}</span>
                    <span className="text-xs text-ink-muted">{plural(c.studentCount, "student")}</span>
                  </span>
                  <ChevronRight aria-hidden className="size-4 text-ink-muted" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {classes.length > 0 && (
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-headline text-lg font-bold text-ink">My recent incidents</h2>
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
