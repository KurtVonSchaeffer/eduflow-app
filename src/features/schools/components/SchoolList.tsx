import { School } from "lucide-react";
import Link from "next/link";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import type { SchoolRow } from "@/features/schools/queries";

export function SchoolList({ schools }: { schools: SchoolRow[] }) {
  if (schools.length === 0) return <EmptyState illustration="clipboard" title="No schools yet." body="Create the first school above." />;
  return (
    <ul className="flex flex-col gap-3">
      {schools.map((s) => (
        <li key={s.id} className="flex items-center gap-4 rounded-card bg-surface p-4 shadow-card sm:p-5">
          <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-lavender-from text-lavender-ink">
            <School aria-hidden className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <Link href={`/super-admin/schools/${s.id}`} className="block truncate font-semibold text-ink hover:underline">
              {s.name}
            </Link>
            <p className="text-xs text-ink-muted">
              {s.slug} · codes start with {s.link_code_prefix}
            </p>
          </div>
          <Chip tone={s.adminCount > 0 ? "mint" : "neutral"}>{`${s.adminCount} ${s.adminCount === 1 ? "admin" : "admins"}`}</Chip>
        </li>
      ))}
    </ul>
  );
}
