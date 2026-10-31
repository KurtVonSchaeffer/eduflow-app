import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listMyStudents } from "@/features/classes/queries";
import { IncidentForm } from "@/features/incidents/components/IncidentForm";

export default async function NewIncidentPage() {
  const students = await listMyStudents();
  return (
    <div>
      <PageHeader title="Log an incident or observation" backHref="/teacher/incidents" />
      {students.length === 0 ? (
        <EmptyState illustration="folder" title="No students yet" body="Ask your school office to add you to a class." />
      ) : (
        <IncidentForm students={students} />
      )}
    </div>
  );
}
