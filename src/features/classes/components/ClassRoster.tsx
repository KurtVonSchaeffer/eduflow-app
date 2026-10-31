import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty-state";
import type { StudentSummary } from "@/features/classes/queries";

/** A teacher's class list: one tappable row per learner. */
export function ClassRoster({ students }: { students: StudentSummary[] }) {
  if (students.length === 0) return <EmptyState illustration="folder" title="No students in this class yet." />;
  return (
    <ul className="flex flex-col gap-2">
      {students.map((s) => (
        <li key={s.id}>
          <Link href={`/teacher/students/${s.id}`} className="flex items-center gap-3 rounded-card bg-surface p-3 pr-4 shadow-card transition duration-150 hover:-translate-y-0.5 active:scale-[0.99]">
            <Avatar name={`${s.firstName} ${s.lastName}`} tone="peach" />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium text-ink" title={`${s.lastName}, ${s.firstName}`}>{s.lastName}, {s.firstName}</span>
              <span className="block font-mono text-xs [overflow-wrap:anywhere] text-ink-muted">{s.admissionNumber}</span>
            </span>
            <ChevronRight aria-hidden className="size-4 shrink-0 text-ink-muted" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
