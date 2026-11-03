import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listMyStudents } from "@/features/classes/queries";
import { phaseForGrade } from "@/features/grade-views/logic";
import { listObservationTypes, listPhases } from "@/features/grade-views/queries";
import { IncidentForm } from "@/features/incidents/components/IncidentForm";

export default async function NewIncidentPage() {
  const [students, phases, observationTypes] = await Promise.all([listMyStudents(), listPhases(), listObservationTypes()]);
  const options = students.map((s) => ({ ...s, phaseId: phaseForGrade(phases, s.grade)?.id ?? null }));
  return (
    <div>
      <PageHeader
        title="Log an incident or observation"
        subtitle="You can add photos or PDFs once the draft is saved."
        backHref="/teacher/incidents"
      />
      {students.length === 0 ? (
        <EmptyState illustration="folder" title="No students yet" body="Ask your school office to add you to a class." />
      ) : (
        <IncidentForm students={options} observationTypes={observationTypes} />
      )}
    </div>
  );
}
