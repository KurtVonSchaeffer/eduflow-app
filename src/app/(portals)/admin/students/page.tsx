import Link from "next/link";
import { StudentTable } from "@/features/roster/components/StudentTable";
import { listStudents } from "@/features/roster/queries";
import { fieldClass, primaryButtonClass } from "@/components/ui/form-styles";

export default async function StudentsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  const { q, status: rawStatus } = await searchParams;
  const status = rawStatus === "withdrawn" ? "withdrawn" : "active";
  const students = await listStudents({ q, status });
  const tab = (s: "active" | "withdrawn", label: string) => (
    <Link
      href={`/admin/students?status=${s}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
      className={`text-xs font-bold uppercase tracking-wider px-3 py-2 rounded-lg ${status === s ? "bg-primary text-white" : "text-on-surface-variant"}`}
    >
      {label}
    </Link>
  );
  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <header className="flex items-center justify-between">
        <h1 className="font-headline font-extrabold text-2xl text-on-surface tracking-tight">Students</h1>
        <Link href="/admin/students/new" className={primaryButtonClass}>Add student</Link>
      </header>
      <div className="flex flex-wrap items-center gap-3">
        <form className="flex-1 min-w-64" action="/admin/students">
          <input type="hidden" name="status" value={status} />
          <input name="q" defaultValue={q} placeholder="Search by name or admission number" aria-label="Search students" className={fieldClass} />
        </form>
        {tab("active", "Active")}
        {tab("withdrawn", "Withdrawn")}
      </div>
      <StudentTable
        students={students}
        emptyText={q ? "No students match your search." : status === "withdrawn" ? "No withdrawn students." : "No students yet. Add your first student."}
      />
      {students.length === 200 && <p className="text-xs text-on-surface-variant">Showing the first 200 — refine your search.</p>}
    </div>
  );
}
