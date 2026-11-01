import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { GradientCard } from "@/components/ui/gradient-card";
import { StatCard } from "@/components/ui/stat-card";
import { gradientBg } from "@/components/ui/tone-classes";
import { formatGrade } from "@/features/classes/grade";
import { getGradeDashboard, listMyHeadedGrades } from "@/features/grade-views/queries";
import { IncidentList } from "@/features/incidents/components/IncidentList";
import { cn } from "@/lib/cn";
import { plural } from "@/lib/format";
import type { Tone } from "@/styles/tokens";

const CLASS_TONES: Tone[] = ["sky", "mint", "peach", "lavender"];

export default async function TeacherGradePage() {
  const grades = await listMyHeadedGrades();
  if (grades.length === 0) {
    return (
      <div className="flex flex-col gap-6">
        <h1 className="font-headline text-2xl font-extrabold text-ink">My grade</h1>
        <EmptyState
          illustration="folder"
          title="You are not a grade head"
          body="Grade heads can see every class in their grade here. Ask your school office if you should be one."
        />
      </div>
    );
  }

  const dashboards = await Promise.all(grades.map((g) => getGradeDashboard(g)));
  return (
    <div className="flex flex-col gap-10">
      {dashboards.map((d, index) => {
        const label = formatGrade(d.grade)!;
        const learners = d.classes.reduce((n, c) => n + c.learnerCount, 0);
        return (
          <section key={d.grade} className="flex flex-col gap-6" aria-label={label} data-testid={`grade-dashboard-${d.grade}`}>
            <GradientCard
              tone={index % 2 === 0 ? "lavender" : "sky"}
              eyebrow="My grade"
              title={label}
              titleAs={index === 0 ? "h1" : "h2"}
              illustration="star"
              meta={
                <>
                  <Chip className="bg-surface/70 text-ink">{plural(d.classes.length, "class", "classes")}</Chip>
                  <Chip className="bg-surface/70 text-ink">{plural(learners, "learner")}</Chip>
                </>
              }
            />

            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              <StatCard tone={d.awaitingReview.length > 0 ? "peach" : "mint"} label="Awaiting review" value={d.awaitingReview.length} testId={`awaiting-${d.grade}`} />
              <StatCard tone="mint" label="Approved this week" value={d.approvedThisWeek.length} testId={`approved-${d.grade}`} />
            </div>

            <div className="flex flex-col gap-3">
              <h2 className="font-headline text-xl font-extrabold text-ink">Classes in {label}</h2>
              {d.classes.length === 0 ? (
                <EmptyState illustration="folder" title={`No classes in ${label} yet`} body="Classes appear here once the school office sets their grade." />
              ) : (
                <ul className="grid gap-3 sm:grid-cols-2">
                  {d.classes.map((c, i) => (
                    <li key={c.id}>
                      <Link
                        href={`/teacher/classes/${c.id}`}
                        className={cn(
                          "group flex min-h-32 flex-col justify-between gap-4 rounded-card p-5 transition duration-150 hover:-translate-y-0.5 hover:shadow-card active:scale-[0.99]",
                          gradientBg[CLASS_TONES[i % CLASS_TONES.length]],
                        )}
                      >
                        <span className="flex items-start justify-between gap-3">
                          <span className="min-w-0 font-headline text-xl leading-tight font-extrabold break-words text-ink">{c.name}</span>
                          <span aria-hidden className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-ink text-white transition-transform duration-150 group-hover:rotate-45">
                            <ArrowUpRight className="size-4" />
                          </span>
                        </span>
                        <span className="w-fit rounded-full bg-surface/70 px-3 py-1 text-xs font-semibold text-ink">{plural(c.learnerCount, "learner")}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex flex-col gap-3">
              <h2 className="font-headline text-xl font-extrabold text-ink">Awaiting review</h2>
              <IncidentList incidents={d.awaitingReview} hrefBase="/teacher/incidents" emptyText="Nothing waiting for review." />
            </div>
            <div className="flex flex-col gap-3">
              <h2 className="font-headline text-xl font-extrabold text-ink">Approved this week</h2>
              <IncidentList incidents={d.approvedThisWeek} hrefBase="/teacher/incidents" emptyText="Nothing approved yet this week." />
            </div>
          </section>
        );
      })}
    </div>
  );
}
