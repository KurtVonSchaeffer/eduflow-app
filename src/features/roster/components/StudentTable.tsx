import Link from "next/link";
import type { ReactNode } from "react";
import { Avatar } from "@/components/ui/avatar";
import { DataTable } from "@/components/ui/data-table";
import type { StudentRow } from "@/features/roster/queries";

export function StudentTable({ students, empty }: { students: StudentRow[]; empty: ReactNode }) {
  return (
    <DataTable
      caption="Students"
      rows={students}
      rowKey={(s) => s.id}
      empty={empty}
      columns={[
        {
          key: "name",
          header: "Name",
          cell: (s) => (
            <Link href={`/admin/students/${s.id}`} className="inline-flex max-w-full items-center gap-3 font-semibold text-ink hover:underline">
              <Avatar name={`${s.first_name} ${s.last_name}`} tone="peach" size="sm" className="hidden md:inline-flex" />
              <span className="truncate">{s.last_name}, {s.first_name}</span>
            </Link>
          ),
        },
        { key: "admission", header: "Admission no.", cell: (s) => <span className="font-mono text-ink-muted">{s.admission_number}</span> },
        { key: "class", header: "Class", cell: (s) => s.className ?? "—" },
        { key: "parents", header: "Parents", cell: (s) => s.guardianCount },
      ]}
    />
  );
}
