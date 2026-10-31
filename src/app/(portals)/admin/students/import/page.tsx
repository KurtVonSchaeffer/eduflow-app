import { PageHeader } from "@/components/ui/page-header";
import { StudentImport } from "@/features/roster/components/StudentImport";

export default function ImportStudentsPage() {
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Import learners" subtitle="Add or update many learners at once from a CSV file." backHref="/admin/students" />
      <StudentImport />
    </div>
  );
}
