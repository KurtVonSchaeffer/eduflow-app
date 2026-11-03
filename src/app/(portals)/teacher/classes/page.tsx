import { ChevronRight, Users } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { formatGrade } from "@/features/classes/grade";
import { listMyClasses } from "@/features/classes/queries";
import { plural } from "@/lib/format";

export default async function TeacherClassesPage() {
  const classes = await listMyClasses();
  return (
    <div>
      <PageHeader title="My classes" />
      {classes.length === 0 ? (
        <EmptyState illustration="folder" title="No classes yet" body="Ask your school office to add you to a class." />
      ) : (
        <ul className="flex flex-col gap-3">
          {classes.map((c) => (
            <li key={c.id}>
              <Link href={`/teacher/classes/${c.id}`} className="flex items-center gap-4 rounded-card bg-surface p-4 shadow-card transition duration-150 hover:-translate-y-0.5 active:scale-[0.99] sm:p-5">
                <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-lavender-from text-lavender-ink">
                  <Users aria-hidden className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-ink">{c.name}</span>
                  <span className="text-xs text-ink-muted">{[formatGrade(c.grade), c.academic_year, plural(c.studentCount, "student")].filter(Boolean).join(" · ")}</span>
                </span>
                <ChevronRight aria-hidden className="size-4 text-ink-muted" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
