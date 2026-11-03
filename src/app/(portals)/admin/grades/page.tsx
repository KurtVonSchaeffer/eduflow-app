import { ArrowUpRight, Layers } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { gradientBg } from "@/components/ui/tone-classes";
import { formatGrade } from "@/features/classes/grade";
import { formatGradeRange } from "@/features/grade-views/logic";
import { getGradesOverview } from "@/features/grade-views/queries";
import { cn } from "@/lib/cn";
import { plural } from "@/lib/format";
import type { Tone } from "@/styles/tokens";

export const metadata = { title: "Grades" };

const PHASE_TONES: Tone[] = ["peach", "sky", "mint", "lavender", "rose"];

export default async function AdminGradesPage() {
  const { groups, ungradedClasses } = await getGradesOverview();
  return (
    <div className="flex flex-col gap-10">
      <PageHeader title="Grades" subtitle="Every grade at a glance: classes, learners and what needs review." />

      {ungradedClasses > 0 && (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-card bg-surface-muted px-5 py-4 text-sm text-ink">
          <Layers aria-hidden className="size-4 shrink-0" />
          <span className="min-w-0 flex-1">
            {plural(ungradedClasses, "class has", "classes have")} no grade yet, so {ungradedClasses === 1 ? "it isn't" : "they aren't"} shown here.
          </span>
          <Button asChild size="sm" variant="soft">
            <Link href="/admin/classes">Set grades</Link>
          </Button>
        </p>
      )}

      {groups.length === 0 ? (
        <EmptyState
          illustration="folder"
          title="No graded classes yet"
          body="Give each class a grade on the Classes page and it will appear here."
          action={
            <Button asChild>
              <Link href="/admin/classes">Go to classes</Link>
            </Button>
          }
        />
      ) : (
        groups.map(({ phase, grades }, gi) => {
          const tone = PHASE_TONES[gi % PHASE_TONES.length];
          return (
            <section key={phase?.id ?? "uncovered"} className="flex flex-col gap-4" aria-labelledby={`phase-${phase?.id ?? "uncovered"}`}>
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h2 id={`phase-${phase?.id ?? "uncovered"}`} className="font-headline text-2xl font-extrabold text-ink">
                  {phase?.name ?? "Not in a phase"}
                </h2>
                <p className="text-sm text-ink-muted">
                  {phase ? formatGradeRange(phase.minGrade, phase.maxGrade) : "Add these grades to a phase in Settings."}
                </p>
              </div>
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {grades.map((g) => {
                  const label = formatGrade(g.grade)!;
                  return (
                    <li key={g.grade}>
                      <Link
                        href={`/admin/grades/${g.grade}`}
                        data-testid={`grade-card-${g.grade}`}
                        className={cn(
                          "group flex min-h-48 flex-col gap-4 rounded-card p-5 transition duration-150 hover:-translate-y-0.5 hover:shadow-card active:scale-[0.99] sm:p-6",
                          gradientBg[tone],
                        )}
                      >
                        <span className="flex items-start justify-between gap-3">
                          <span className="min-w-0">
                            <span className="block font-headline text-3xl leading-none font-extrabold tracking-[-0.02em] text-ink">{label}</span>
                            <span className="mt-2 block text-sm text-ink/75">
                              {plural(g.classCount, "class", "classes")} · {plural(g.learnerCount, "learner")}
                            </span>
                          </span>
                          <span aria-hidden className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-ink text-white transition-transform duration-150 group-hover:rotate-45">
                            <ArrowUpRight className="size-4" />
                          </span>
                        </span>
                        <span className="mt-auto grid grid-cols-2 gap-2">
                          <span className={cn("rounded-2xl px-3 py-2", g.awaitingReview > 0 ? "bg-ink text-white" : "bg-surface/70 text-ink")}>
                            <span className="block font-headline text-2xl font-extrabold tabular-nums">{g.awaitingReview}</span>
                            <span className="block text-xs font-semibold opacity-80">Awaiting review</span>
                          </span>
                          <span className="rounded-2xl bg-surface/70 px-3 py-2 text-ink">
                            <span className="block font-headline text-2xl font-extrabold tabular-nums">{g.approvedThisWeek}</span>
                            <span className="block text-xs font-semibold opacity-80">Approved this week</span>
                          </span>
                        </span>
                        <span className="truncate text-xs font-semibold text-ink/80" title={g.heads.join(", ") || undefined}>
                          {g.heads.length > 0 ? `Grade head: ${g.heads.join(", ")}` : "No grade head"}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })
      )}
    </div>
  );
}
