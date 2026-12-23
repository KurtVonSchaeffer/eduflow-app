import { notFound } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { GradientCard } from "@/components/ui/gradient-card";
import { IconButton } from "@/components/ui/icon-button";
import { LearnerPhotos } from "@/features/attachments/components/LearnerPhotos";
import { listLearnerPhotos } from "@/features/attachments/queries";
import { DetentionsCard } from "@/features/discipline/components/DetentionsCard";
import { listDetentions } from "@/features/discipline/queries";
import { ArrangementToggle } from "@/features/fees/components/ArrangementToggle";
import { FeeEntryForm } from "@/features/fees/components/FeeEntryForm";
import { FeeStatement } from "@/features/fees/components/FeeStatement";
import { hasFeeArrangement, listFeeEntries } from "@/features/fees/queries";
import { GuardianList } from "@/features/guardians/components/GuardianList";
import { LearnerCareEditor } from "@/features/learner-care/components/LearnerCareEditor";
import { getLearnerCare } from "@/features/learner-care/queries";
import { listGuardians } from "@/features/guardians/queries";
import { LinkCodePanel } from "@/features/link-codes/components/LinkCodePanel";
import { ThreadList } from "@/features/messages/components/ThreadList";
import { listThreads } from "@/features/messages/queries";
import { StudentForm } from "@/features/roster/components/StudentForm";
import { WithdrawButton } from "@/features/roster/components/WithdrawButton";
import { getLinkCodeStatus, getStudent, listClassOptions } from "@/features/roster/queries";
import { ArrowLeft, FileText } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth";
import { AttendanceCounts, AttendanceDayList } from "@/features/attendance/components/AttendanceSummary";
import { HISTORY_SCHOOL_DAYS, sastToday, schoolDaysBack, yearStart } from "@/features/attendance/logic";
import { listLearnerAttendance } from "@/features/attendance/queries";
import { AdminConsentCard } from "@/features/privacy/components/AdminConsentCard";
import { getLearnerConsent } from "@/features/privacy/queries";
import { getSchool } from "@/features/schools/queries";
import { requireRole } from "@/lib/auth";

export default async function StudentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, me] = await Promise.all([params, requireRole("admin")]);
  const student = await getStudent(id);
  if (!student) notFound();
  const profile = await requireRole("admin");
  const school = profile.school_id ? await getSchool(profile.school_id) : null;
  const graceOpen = !!school?.consent_grace_ends_on && school.consent_grace_ends_on >= new Date().toISOString().slice(0, 10);
  const today = sastToday(new Date());
  const recentFrom = schoolDaysBack(today, HISTORY_SCHOOL_DAYS);
  const yearFrom = yearStart(today);
  const [classes, guardians, code, care, attendance, photos, threads, fees, arrangement, detentions, consent] = await Promise.all([
    listClassOptions(student.class_id),
    listGuardians(id),
    getLinkCodeStatus(id),
    getLearnerCare(id),
    listLearnerAttendance(id, recentFrom < yearFrom ? recentFrom : yearFrom),
    listLearnerPhotos(id),
    listThreads(id),
    listFeeEntries(id),
    hasFeeArrangement(id),
    listDetentions(id),
    getLearnerConsent(id),
  ]);
  const conversations = threads.filter((t) => t.lastAt);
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
        action={
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="soft">
              <Link href={`/admin/students/${student.id}/record`}>
                <FileText aria-hidden className="size-4" />
                Full record
              </Link>
            </Button>
            <WithdrawButton studentId={student.id} status={student.status} />
          </div>
        }
      />
      <div className="grid gap-5 lg:grid-cols-[3fr_2fr] lg:items-start">
        <div className="flex flex-col gap-5">
          <StudentForm classes={classes} student={student} consentOnFile={consent.consented || graceOpen} />
          <AdminConsentCard consent={consent} />
          <Card title="Attendance">
            <div className="flex flex-col gap-4" data-testid="learner-attendance">
              <div className="flex flex-col gap-2">
                <h3 className="text-sm font-semibold text-ink">This year</h3>
                <AttendanceCounts rows={attendance.filter((r) => r.date >= yearFrom)} />
              </div>
              <div className="flex flex-col gap-1">
                <h3 className="text-sm font-semibold text-ink">Last {HISTORY_SCHOOL_DAYS} school days</h3>
                <AttendanceDayList rows={attendance.filter((r) => r.date >= recentFrom)} showNotes emptyText="No registers recorded for this learner in this time." />
              </div>
            </div>
          </Card>
          <DetentionsCard studentId={student.id} detentions={detentions} today={today} myName={me.full_name} canGive={!withdrawn} canCorrect />
          <Card title="Contacts and medical">
            <LearnerCareEditor studentId={student.id} contacts={care.contacts} medical={care.medical} />
          </Card>
        </div>
        <div className="flex flex-col gap-5">
          <LinkCodePanel studentId={student.id} active={code} disabled={withdrawn} />
          <GuardianList studentId={student.id} guardians={guardians} />
          <Card title="School fees">
            <div className="flex flex-col gap-4">
              {fees.length > 0 ? <FeeStatement entries={fees} removable /> : <p className="text-sm text-ink-muted">Nothing charged yet.</p>}
              <FeeEntryForm studentId={student.id} today={today} />
              {(fees.length > 0 || arrangement) && <ArrangementToggle studentId={student.id} active={arrangement} />}
            </div>
          </Card>
          {conversations.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="font-headline text-lg font-extrabold text-ink">Messages with teachers</h2>
              <ThreadList threads={conversations} hrefOf={(t) => `/admin/students/${t.studentId}/messages/${t.parentId}`} nameOf={(t) => t.parentName} />
            </section>
          )}
          {photos.length > 0 && (
            <Card title="Photos sent to parents">
              <LearnerPhotos photos={photos} removableBy="all" emptyText="" />
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
