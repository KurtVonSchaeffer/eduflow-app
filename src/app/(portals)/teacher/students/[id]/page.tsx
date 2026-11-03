import { notFound } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { GradientCard } from "@/components/ui/gradient-card";
import { getVisibleStudent } from "@/features/classes/queries";
import { IncidentList } from "@/features/incidents/components/IncidentList";
import { listIncidentsForStudent } from "@/features/incidents/queries";
import { CareReadOnly } from "@/features/learner-care/components/CareDisplay";
import { getLearnerCare } from "@/features/learner-care/queries";

export default async function TeacherStudentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const student = await getVisibleStudent(id); // RLS: only students this teacher teaches
  if (!student) notFound();
  const [incidents, care] = await Promise.all([listIncidentsForStudent(student.id), getLearnerCare(student.id)]);
  return (
    <div className="flex flex-col gap-6">
      <GradientCard
        tone="peach"
        titleAs="h1"
        title={`${student.first_name} ${student.last_name}`}
        illustration="book"
        meta={
          <>
            <Chip className="font-mono">{student.admission_number}</Chip>
            <Chip>{student.classes?.name ?? "No class"}</Chip>
          </>
        }
      />
      <Card title="Contacts and medical">
        <CareReadOnly contacts={care.contacts} medical={care.medical} />
      </Card>
      <section className="flex flex-col gap-3">
        <h2 className="font-headline text-lg font-bold text-ink">Incidents &amp; observations</h2>
        <IncidentList incidents={incidents} hrefBase="/teacher/incidents" emptyText="No incidents recorded for this student." />
      </section>
    </div>
  );
}
