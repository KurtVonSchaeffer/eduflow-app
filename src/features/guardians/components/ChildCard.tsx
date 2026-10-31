import { formatDate } from "@/lib/format";
import Link from "next/link";
import type { ChildSummary } from "@/features/guardians/queries";

export function ChildCard({ child }: { child: ChildSummary }) {
  return (
    <Link
      href={`/parent/children/${child.id}`}
      className="block bg-surface-container-lowest rounded-xl border border-outline-variant/10 p-6 hover:bg-surface-container-low space-y-2"
    >
      <p className="font-headline text-lg font-bold text-on-surface">{child.firstName} {child.lastName}</p>
      <p className="text-sm text-on-surface-variant">
        {child.className ?? "Class not assigned yet"}
        {child.homeroomTeacher ? ` · ${child.homeroomTeacher}` : ""}
      </p>
      <p className="text-xs text-on-surface-variant">
        {child.latestUpdate
          ? `Latest update: ${child.latestUpdate.title} (${formatDate(child.latestUpdate.occurredAt)})`
          : "No updates yet"}
      </p>
    </Link>
  );
}
