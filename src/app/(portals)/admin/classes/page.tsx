import Link from "next/link";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { ClassForm } from "@/features/classes/components/ClassForm";
import { formatGrade } from "@/features/classes/grade";
import { listClasses, listTeachers } from "@/features/classes/queries";

export default async function AdminClassesPage() {
  const [classes, teachers] = await Promise.all([listClasses(), listTeachers()]);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Classes" />
      <ClassForm teachers={teachers} />
      <DataTable
        caption="Classes"
        rows={classes}
        rowKey={(c) => c.id}
        empty={<EmptyState illustration="folder" title="No classes yet." body="Create your first class above." />}
        columns={[
          { key: "name", header: "Class", cell: (c) => <Link href={`/admin/classes/${c.id}`} className="font-semibold text-ink hover:underline">{c.name}</Link> },
          { key: "grade", header: "Grade", cell: (c) => formatGrade(c.grade) ?? "—" },
          { key: "year", header: "Year", cell: (c) => c.academic_year ?? "—" },
          { key: "teachers", header: "Teachers", cell: (c) => c.teacherNames.join(", ") || "—" },
          { key: "students", header: "Students", cell: (c) => c.studentCount },
        ]}
      />
    </div>
  );
}
