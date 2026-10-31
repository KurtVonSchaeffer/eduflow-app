import Link from "next/link";
import { notFound } from "next/navigation";
import { GuardianList } from "@/features/guardians/components/GuardianList";
import { listGuardians } from "@/features/guardians/queries";
import { LinkCodePanel } from "@/features/link-codes/components/LinkCodePanel";
import { StudentForm } from "@/features/roster/components/StudentForm";
import { WithdrawButton } from "@/features/roster/components/WithdrawButton";
import { getLinkCodeStatus, getStudent, listClassOptions } from "@/features/roster/queries";

export default async function StudentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const student = await getStudent(id);
  if (!student) notFound();
  const [classes, guardians, code] = await Promise.all([listClassOptions(), listGuardians(id), getLinkCodeStatus(id)]);
  const withdrawn = student.status === "withdrawn";
  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <Link href="/admin/students" className="text-xs font-bold uppercase tracking-wider text-primary hover:underline">← Students</Link>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-headline font-extrabold text-2xl text-on-surface tracking-tight">
            {student.first_name} {student.last_name}
          </h1>
          <p className="text-sm text-on-surface-variant">
            <span className="font-mono">{student.admission_number}</span> · {student.className ?? "No class"} ·{" "}
            <span className={withdrawn ? "font-semibold text-[#93000a]" : ""}>{withdrawn ? "Withdrawn" : "Active"}</span>
          </p>
        </div>
        <WithdrawButton studentId={student.id} status={student.status} />
      </header>
      <StudentForm classes={classes} student={student} />
      <LinkCodePanel studentId={student.id} active={code} disabled={withdrawn} />
      <GuardianList studentId={student.id} guardians={guardians} />
    </div>
  );
}
