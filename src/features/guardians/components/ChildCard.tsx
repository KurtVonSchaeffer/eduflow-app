import { CalendarDays, ChevronRight } from "lucide-react";
import Link from "next/link";
import { Chip } from "@/components/ui/chip";
import { Illustration } from "@/components/ui/illustration";
import type { ChildSummary } from "@/features/guardians/queries";
import { formatDate } from "@/lib/format";

export function ChildCard({ child }: { child: ChildSummary }) {
  return (
    <Link
      href={`/parent/children/${child.id}`}
      className="relative block overflow-hidden rounded-hero bg-gradient-to-br from-peach-from to-peach-to p-6 pr-28 transition duration-150 hover:-translate-y-0.5 active:scale-[0.99] hover:shadow-card sm:pr-36"
    >
      <p className="font-headline text-2xl font-bold break-words text-ink">{child.firstName} {child.lastName}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Chip tone="neutral" className="bg-surface/70 text-ink">{child.className ?? "Class not assigned yet"}</Chip>
        {child.homeroomTeacher && <Chip tone="neutral" className="bg-surface/70 text-ink">{child.homeroomTeacher}</Chip>}
      </div>
      <p className="mt-4 flex items-center gap-2 text-sm text-ink/80">
        <CalendarDays aria-hidden className="size-4 shrink-0" />
        <span className="line-clamp-2">
          {child.latestUpdate
            ? `Latest update: ${child.latestUpdate.title} (${formatDate(child.latestUpdate.occurredAt)})`
            : "No updates yet"}
        </span>
      </p>
      <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-ink">
        View updates <ChevronRight aria-hidden className="size-4" />
      </span>
      <Illustration name="book" size={140} className="absolute -right-1 -bottom-2 size-24 max-[359px]:hidden sm:size-32" />
    </Link>
  );
}
