import { PageHeader } from "@/components/ui/page-header";
import { StudentForm } from "@/features/roster/components/StudentForm";
import { listClassOptions } from "@/features/roster/queries";

export default async function NewStudentPage() {
  const classes = await listClassOptions();
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Add student" backHref="/admin/students" />
      <StudentForm classes={classes} />
    </div>
  );
}
