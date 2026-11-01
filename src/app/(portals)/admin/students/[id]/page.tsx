import { notFound } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { GradientCard } from "@/components/ui/gradient-card";
import { IconButton } from "@/components/ui/icon-button";
import { GuardianList } from "@/features/guardians/components/GuardianList";
import { LearnerCareEditor } from "@/features/learner-care/components/LearnerCareEditor";
import { getLearnerCare } from "@/features/learner-care/queries";
import { listGuardians } from "@/features/guardians/queries";
import { LinkCodePanel } from "@/features/link-codes/components/LinkCodePanel";
import { StudentForm } from "@/features/roster/components/StudentForm";
import { WithdrawButton } from "@/features/roster/components/WithdrawButton";
import { getLinkCodeStatus, getStudent, listClassOptions } from "@/features/roster/queries";
import { ArrowLeft } from "lucide-react";

export default async function StudentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const student = await getStudent(id);
  if (!student) notFound();
  const [classes, guardians, code, care] = await Promise.all([listClassOptions(student.class_id), listGuardians(id), getLinkCodeStatus(id), getLearnerCare(id)]);
  const withdrawn = student.status === "withdrawn";
  return (
    <div className="flex flex-col gap-5">
      <IconButton href="/admin/students" label="Back" icon={ArrowLeft} />
      <GradientCard
        tone={withdrawn ? "rose" : "peach"}
        titleAs="h1"
        title={`${student.first_name} ${student.last_name}`}
        illustration="book"
        meta={
          <>
            <Chip tone="neutral" className="bg-surface/70 font-mono text-ink">{student.admission_number}</Chip>
            <Chip tone="neutral" className="bg-surface/70 text-ink">{student.className ?? "No class"}</Chip>
            <Chip tone={withdrawn ? "danger" : "success"}>{withdrawn ? "Withdrawn" : "Active"}</Chip>
          </>
        }
        action={<WithdrawButton studentId={student.id} status={student.status} />}
      />
      <div className="grid gap-5 lg:grid-cols-[3fr_2fr] lg:items-start">
        <div className="flex flex-col gap-5">
          <StudentForm classes={classes} student={student} />
          <Card title="Contacts and medical">
            <LearnerCareEditor studentId={student.id} contacts={care.contacts} medical={care.medical} />
          </Card>
        </div>
        <div className="flex flex-col gap-5">
          <LinkCodePanel studentId={student.id} active={code} disabled={withdrawn} />
          <GuardianList studentId={student.id} guardians={guardians} />
        </div>
      </div>
    </div>
  );
}
