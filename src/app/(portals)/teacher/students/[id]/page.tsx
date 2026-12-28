import { notFound } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { GradientCard } from "@/components/ui/gradient-card";
import { LearnerPhotos } from "@/features/attachments/components/LearnerPhotos";
import { SendPhotos } from "@/features/attachments/components/SendPhotos";
import { canSendPhotosOf, listLearnerPhotos } from "@/features/attachments/queries";
import { getVisibleStudent, teachesStudent } from "@/features/classes/queries";
import { DetentionsCard } from "@/features/discipline/components/DetentionsCard";
import { listDetentions } from "@/features/discipline/queries";
import { IncidentList } from "@/features/incidents/components/IncidentList";
import { listIncidentsForStudent } from "@/features/incidents/queries";
import { CareReadOnly } from "@/features/learner-care/components/CareDisplay";
import { getLearnerCare } from "@/features/learner-care/queries";
import { ThreadList } from "@/features/messages/components/ThreadList";
import { isDirectContactOn, listThreads } from "@/features/messages/queries";
import { sastToday } from "@/features/attendance/logic";
import { requireRole } from "@/lib/auth";

export default async function TeacherStudentPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, me] = await Promise.all([params, requireRole("teacher")]);
  const student = await getVisibleStudent(id); // RLS: only students this teacher teaches
  if (!student) notFound();
  const [incidents, care, photos, canSendPhotos, threads, contactOn, teaches, detentions] = await Promise.all([
    listIncidentsForStudent(student.id),
    getLearnerCare(student.id),
    listLearnerPhotos(student.id),
    canSendPhotosOf(student.id),
    listThreads(student.id),
    isDirectContactOn(),
    teachesStudent(student.id),
    listDetentions(student.id),
  ]);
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
      {contactOn && threads.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="font-headline text-lg font-bold text-ink">Message a parent</h2>
          <ThreadList threads={threads} hrefOf={(t) => `/teacher/messages/${t.studentId}/${t.parentId}`} nameOf={(t) => t.parentName} />
        </section>
      )}
      {(canSendPhotos || photos.length > 0) && (
        <Card
          title="Photos"
          actions={canSendPhotos && <SendPhotos learners={[{ id: student.id, name: `${student.first_name} ${student.last_name}` }]} />}
        >
          <LearnerPhotos photos={photos} removableBy={teaches ? me.id : null} emptyText="No photos sent yet." />
        </Card>
      )}
      <section className="flex flex-col gap-3">
        <h2 className="font-headline text-lg font-bold text-ink">Incidents &amp; observations</h2>
        <IncidentList incidents={incidents} hrefBase="/teacher/incidents" emptyText="No incidents recorded for this student." />
      </section>
      <DetentionsCard studentId={student.id} detentions={detentions} today={sastToday(new Date())} myName={me.full_name} canGive />
    </div>
  );
}
