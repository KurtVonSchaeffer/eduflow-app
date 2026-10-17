import Link from "next/link";
import type { StudentRow } from "@/features/roster/queries";

export function StudentTable({ students, emptyText }: { students: StudentRow[]; emptyText: string }) {
  if (students.length === 0) return <p className="text-sm text-on-surface-variant">{emptyText}</p>;
  return (
    <table className="w-full text-sm bg-surface-container-lowest rounded-xl overflow-hidden">
      <thead className="text-left text-[11px] uppercase tracking-wider text-on-surface-variant">
        <tr>
          <th className="p-3">Name</th>
          <th className="p-3">Admission no.</th>
          <th className="p-3">Class</th>
          <th className="p-3">Parents</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-outline-variant/10">
        {students.map((s) => (
          <tr key={s.id}>
            <td className="p-3">
              <Link href={`/admin/students/${s.id}`} className="font-medium text-on-surface hover:underline">
                {s.last_name}, {s.first_name}
              </Link>
            </td>
            <td className="p-3 font-mono text-on-surface-variant">{s.admission_number}</td>
            <td className="p-3">{s.className ?? "—"}</td>
            <td className="p-3">{s.guardianCount}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
