import { FileUp, Plus, Search } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/field";
import { FilterTabs } from "@/components/ui/filter-tabs";
import { PageHeader } from "@/components/ui/page-header";
import { StudentTable } from "@/features/roster/components/StudentTable";
import { listStudents } from "@/features/roster/queries";

export default async function StudentsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  const { q, status: rawStatus } = await searchParams;
  const status = rawStatus === "withdrawn" ? "withdrawn" : "active";
  const students = await listStudents({ q, status });
  const href = (s: "active" | "withdrawn") => `/admin/students?status=${s}${q ? `&q=${encodeURIComponent(q)}` : ""}`;
  const addButton = (
    <>
      <Button asChild variant="soft">
        <Link href="/admin/students/import">
          <FileUp aria-hidden className="size-4" />
          Import from CSV
        </Link>
      </Button>
      <Button asChild>
        <Link href="/admin/students/new">
          <Plus aria-hidden className="size-4" />
          Add student
        </Link>
      </Button>
    </>
  );

  const empty = q ? (
    <EmptyState illustration="folder" title="No students match your search." />
  ) : status === "withdrawn" ? (
    <EmptyState illustration="folder" title="No withdrawn students." />
  ) : (
    <EmptyState
      illustration="folder"
      title="No learners yet"
      body="Add your first learner to start linking parents."
      action={
        <Button asChild>
          <Link href="/admin/students/new">Add a learner</Link>
        </Button>
      }
    />
  );

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Students" actions={addButton} />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <form className="relative flex-1" action="/admin/students" role="search">
          <input type="hidden" name="status" value={status} />
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-ink-muted" />
          <Input name="q" defaultValue={q} placeholder="Search by name or admission number" aria-label="Search students" className="bg-surface pl-11 shadow-card" />
        </form>
        <FilterTabs
          label="Student status"
          items={[
            { href: href("active"), label: "Active", active: status === "active" },
            { href: href("withdrawn"), label: "Withdrawn", active: status === "withdrawn" },
          ]}
        />
      </div>
      <StudentTable students={students} empty={empty} />
      {students.length === 200 && <p className="text-xs text-ink-muted">Showing the first 200. Refine your search to see others.</p>}
    </div>
  );
}
