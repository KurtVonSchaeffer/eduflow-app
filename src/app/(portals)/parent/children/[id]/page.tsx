import { ArrowLeft, BellDot, CalendarDays, MessageCircle } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { GradientCard } from "@/components/ui/gradient-card";
import { IconButton } from "@/components/ui/icon-button";
import { ReportAbsence } from "@/features/absences/components/ReportAbsence";
import { listUpcomingAbsences } from "@/features/absences/queries";
import { AttachmentList } from "@/features/attachments/components/AttachmentList";
import { LearnerPhotos } from "@/features/attachments/components/LearnerPhotos";
import { listIncidentAttachments, listLearnerPhotos } from "@/features/attachments/queries";
import { getChild, listChildUpdates } from "@/features/guardians/queries";
import { ParentAttendanceSection } from "@/features/attendance/components/AttendanceSummary";
import { formatSchoolDate, sastToday, yearStart } from "@/features/attendance/logic";
import { listLearnerAttendance } from "@/features/attendance/queries";
import { FeeStatement } from "@/features/fees/components/FeeStatement";
import { listFeeEntries } from "@/features/fees/queries";
import { HomeworkList } from "@/features/homework/components/HomeworkList";
import { listHomework } from "@/features/homework/queries";
import { ParentCareSection } from "@/features/learner-care/components/ParentCareSection";
import { isStudentActive } from "@/features/learner-care/queries";
import { listReportCards, listSharedMarks } from "@/features/marks/queries";
import { MessageAboutLink } from "@/features/messages/components/MessageAboutLink";
import { isDirectContactOn } from "@/features/messages/queries";
import { ChildInformationCard } from "@/features/privacy/components/ChildInformationCard";
import { ConsentPanel } from "@/features/privacy/components/ConsentPanel";
import { getDeletionRequest, getLearnerConsent } from "@/features/privacy/queries";
import { unreadIds } from "@/features/read-receipts/logic";
import { markIncidentsRead, readIncidentIds } from "@/features/read-receipts/queries";
import { getSchool } from "@/features/schools/queries";
import { requireRole } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import type { Tone } from "@/styles/tokens";

const TYPE: Record<string, { label: string; tone: Tone | "neutral" }> = {
  behavioural: { label: "Behaviour", tone: "rose" },
  academic: { label: "Academic", tone: "sky" },
  health: { label: "Health", tone: "lavender" },
  positive: { label: "Positive", tone: "mint" },
  other: { label: "Note", tone: "neutral" },
};

export default async function ChildPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, me] = await Promise.all([params, requireRole("parent")]);
  const today = sastToday(new Date());
  const child = await getChild(id); // RLS: only the parent's own children
  if (!child) notFound();
  const [updates, attendance, photos, contactOn, homework, fees, school, absences, active, marks, reports, deletion, consent] = await Promise.all([
    listChildUpdates(child.id),
    listLearnerAttendance(child.id, yearStart(today)),
    listLearnerPhotos(child.id),
    isDirectContactOn(),
    listHomework(child.classId, today),
    listFeeEntries(child.id),
    me.school_id ? getSchool(me.school_id) : null,
    listUpcomingAbsences(child.id, today),
    isStudentActive(child.id),
    listSharedMarks(child.id),
    listReportCards(child.id),
    getDeletionRequest(child.id),
    getLearnerConsent(child.id),
  ]);
  // RLS: only files an administrator shared, on approved updates.
  const files = await listIncidentAttachments(updates.map((u) => u.id));
  // Work out what is new BEFORE recording this visit, so the "New" chip shows on the visit that reads them.
  const fresh = unreadIds(updates.map((u) => u.id), await readIncidentIds(updates.map((u) => u.id)));
  await markIncidentsRead(fresh);
  const isNew = new Set(fresh);
  const messageAbout = (about: string, name: string) => contactOn && <MessageAboutLink studentId={child.id} about={about} name={name} />;
  return (
    <div className="flex flex-col gap-6">
      <IconButton href="/parent/dashboard" label="Back" icon={ArrowLeft} />
      <GradientCard
        tone="peach"
        titleAs="h1"
        title={`${child.firstName} ${child.lastName}`}
        illustration="book"
        meta={<Chip tone="neutral" className="bg-surface/70 text-ink">{child.className ?? "Class not assigned yet"}</Chip>}
        action={
          contactOn && (
            <Button asChild size="sm">
              <Link href={`/parent/messages/${child.id}`}>
                <MessageCircle aria-hidden className="size-4" />
                Message teachers
              </Link>
            </Button>
          )
        }
      >
        {child.homeroomTeacher && <p className="text-sm text-ink/80">Homeroom teacher: {child.homeroomTeacher}</p>}
      </GradientCard>

      {homework.length > 0 && (
        <Card title="Homework">
          <HomeworkList homework={homework} today={today} actionFor={(h) => messageAbout(`homework:${h.id}`, `"${h.title}"`)} />
        </Card>
      )}

      {(marks.length > 0 || reports.length > 0) && (
        <Card title="Marks and reports">
          {reports.length > 0 && (
            <ul className="mb-4 flex flex-wrap gap-2 last:mb-0">
              {reports.map((r) => (
                <li key={r.id}>
                  <Button asChild variant="soft">
                    <Link href={`/parent/children/${child.id}/reports/${r.id}`}>{`Term ${r.term} report, ${r.academicYear}`}</Link>
                  </Button>
                </li>
              ))}
            </ul>
          )}
          {marks.length > 0 && (
            <ul className="flex flex-col divide-y divide-line" data-testid="shared-marks">
              {marks.map((m) => (
                <li key={m.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="font-semibold [overflow-wrap:anywhere] text-ink">{`${m.subject}: ${m.title}`}</p>
                    <p className="text-sm text-ink-muted">{formatSchoolDate(m.date)}</p>
                  </div>
                  <p className="shrink-0 font-semibold text-ink tabular-nums">{`${m.mark} / ${m.outOf}`}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {photos.length > 0 && (
        <Card title="Photos">
          <LearnerPhotos photos={photos} removableBy={null} emptyText="" />
        </Card>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="font-headline text-lg font-bold text-ink">Updates from school</h2>
        {updates.length === 0 ? (
          <EmptyState illustration="chat" title="No updates yet" body="When the school shares an update about your child, it appears here." />
        ) : (
          <ol className="relative flex flex-col gap-3 border-l-2 border-line pl-5">
            {updates.map((u) => {
              const t = TYPE[u.type] ?? TYPE.other;
              return (
                <li key={u.id} className="relative rounded-card bg-surface p-5 shadow-card">
                  <span aria-hidden className="absolute top-6 -left-[27px] size-3 rounded-full bg-ink ring-4 ring-canvas" />
                  <div className="flex flex-wrap gap-2">
                    {isNew.has(u.id) && (
                      <Chip icon={BellDot} className="bg-ink text-white">
                        <span data-testid="update-new">New</span>
                      </Chip>
                    )}
                    <Chip tone={t.tone}>{t.label}</Chip>
                    <Chip icon={CalendarDays}>{formatDate(u.occurredAt)}</Chip>
                  </div>
                  <h3 className="mt-3 font-semibold text-ink">{u.title}</h3>
                  <p className="mt-1 text-sm whitespace-pre-wrap text-ink">{u.summary}</p>
                  {(files.get(u.id)?.length ?? 0) > 0 && (
                    <div className="mt-4">
                      <AttachmentList attachments={files.get(u.id) ?? []} />
                    </div>
                  )}
                  {messageAbout(`update:${u.id}`, `"${u.title}"`)}
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {active && <ReportAbsence studentId={child.id} firstName={child.firstName} today={today} reports={absences} myId={me.id} />}

      <ParentAttendanceSection
        rows={attendance}
        firstName={child.firstName}
        actionFor={(date) => messageAbout(`absence:${date}`, formatSchoolDate(date))}
      />

      {fees.length > 0 && (
        <div id="fees" className="scroll-mt-6">
          <Card title="School fees">
            <FeeStatement entries={fees} />
            {school?.fee_payment_details && (
              <div className="mt-4 border-t border-line pt-4">
                <h3 className="text-sm font-semibold text-ink">How to pay</h3>
                <p className="mt-1 text-sm [overflow-wrap:anywhere] whitespace-pre-wrap text-ink">{school.fee_payment_details}</p>
              </div>
            )}
          </Card>
        </div>
      )}

      {consent.consented ? (
        <ParentCareSection studentId={child.id} firstName={child.firstName} />
      ) : (
        <p className="rounded-card bg-surface p-5 text-sm text-ink-muted">
          Contact and medical details stay hidden until a parent or guardian records consent.
        </p>
      )}

      <ConsentPanel studentId={child.id} firstName={child.firstName} consent={consent} />

      <ChildInformationCard studentId={child.id} firstName={child.firstName} request={deletion} />
    </div>
  );
}
