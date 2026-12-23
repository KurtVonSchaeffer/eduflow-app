import { CalendarRange } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterTabs } from "@/components/ui/filter-tabs";
import { PageHeader } from "@/components/ui/page-header";
import { ClassForm } from "@/features/classes/components/ClassForm";
import { formatGrade } from "@/features/classes/grade";
import { listClasses, listSchoolGradeOptions, listTeachers } from "@/features/classes/queries";
import { formatDate } from "@/lib/format";

export default async function AdminClassesPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const { view } = await searchParams;
  const archived = view === "archived";
  const [classes, teachers, gradeOptions] = await Promise.all([
    listClasses({ archived }),
    archived ? Promise.resolve([]) : listTeachers(),
    archived ? Promise.resolve([]) : listSchoolGradeOptions(),
  ]);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Classes"
        actions={
          <Button asChild variant="soft">
            <Link href="/admin/rollover">
              <CalendarRange aria-hidden className="size-4" />
              Move to a new year
            </Link>
          </Button>
        }
      />
      <FilterTabs
        label="Class status"
        items={[
          { href: "/admin/classes", label: "Active", active: !archived },
          { href: "/admin/classes?view=archived", label: "Archived", active: archived },
        ]}
      />
      {!archived && <ClassForm teachers={teachers} gradeOptions={gradeOptions} />}
      <DataTable
        caption={archived ? "Archived classes" : "Classes"}
        rows={classes}
        rowKey={(c) => c.id}
        empty={
          archived ? (
            <EmptyState illustration="folder" title="No archived classes." body="Classes are archived when you move the school to a new year." />
          ) : (
            <EmptyState illustration="folder" title="No classes yet." body="Create your first class above." />
          )
        }
        columns={[
          { key: "name", header: "Class", cell: (c) => <Link href={`/admin/classes/${c.id}`} className="font-semibold text-ink hover:underline">{c.name}</Link> },
          { key: "grade", header: "Grade", cell: (c) => formatGrade(c.grade) ?? "—" },
          { key: "year", header: "Year", cell: (c) => c.academic_year ?? "—" },
          ...(archived
            ? [{ key: "archived", header: "Archived", cell: (c: (typeof classes)[number]) => (c.archived_at ? formatDate(c.archived_at) : "—") }]
            : [
                { key: "teachers", header: "Teachers", cell: (c: (typeof classes)[number]) => c.teacherNames.join(", ") || "—" },
                { key: "students", header: "Students", cell: (c: (typeof classes)[number]) => c.studentCount },
              ]),
        ]}
      />
    </div>
  );
}
