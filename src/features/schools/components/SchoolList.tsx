import Link from "next/link";
import type { SchoolRow } from "@/features/schools/queries";

export function SchoolList({ schools }: { schools: SchoolRow[] }) {
  if (schools.length === 0) return <p className="text-sm text-on-surface-variant">No schools yet.</p>;
  return (
    <ul className="divide-y divide-outline-variant/10 bg-surface-container-lowest rounded-xl border border-outline-variant/10">
      {schools.map((s) => (
        <li key={s.id} className="flex items-center justify-between p-4">
          <div>
            <Link href={`/super-admin/schools/${s.id}`} className="font-semibold text-on-surface hover:underline">
              {s.name}
            </Link>
            <p className="text-xs text-on-surface-variant">
              {s.slug} · codes start with {s.link_code_prefix}
            </p>
          </div>
          <span className="text-xs font-semibold text-on-surface-variant">
            {s.adminCount} {s.adminCount === 1 ? "admin" : "admins"}
          </span>
        </li>
      ))}
    </ul>
  );
}
