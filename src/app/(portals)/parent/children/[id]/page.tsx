import { ArrowLeft, BellDot, CalendarDays } from "lucide-react";
import { notFound } from "next/navigation";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { GradientCard } from "@/components/ui/gradient-card";
import { IconButton } from "@/components/ui/icon-button";
import { AttachmentList } from "@/features/attachments/components/AttachmentList";
import { listIncidentAttachments } from "@/features/attachments/queries";
import { getChild, listChildUpdates } from "@/features/guardians/queries";
import { ParentAttendanceSection } from "@/features/attendance/components/AttendanceSummary";
import { sastToday, yearStart } from "@/features/attendance/logic";
import { listLearnerAttendance } from "@/features/attendance/queries";
import { ParentCareSection } from "@/features/learner-care/components/ParentCareSection";
import { unreadIds } from "@/features/read-receipts/logic";
import { markIncidentsRead, readIncidentIds } from "@/features/read-receipts/queries";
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
  const { id } = await params;
  const child = await getChild(id); // RLS: only the parent's own children
  if (!child) notFound();
  const [updates, attendance] = await Promise.all([listChildUpdates(child.id), listLearnerAttendance(child.id, yearStart(sastToday(new Date())))]);
  // RLS: only files an administrator shared, on approved updates.
  const files = await listIncidentAttachments(updates.map((u) => u.id));
  // Work out what is new BEFORE recording this visit, so the "New" chip shows on the visit that reads them.
  const fresh = unreadIds(updates.map((u) => u.id), await readIncidentIds(updates.map((u) => u.id)));
  await markIncidentsRead(fresh);
  const isNew = new Set(fresh);
  return (
    <div className="flex flex-col gap-6">
      <IconButton href="/parent/dashboard" label="Back" icon={ArrowLeft} />
      <GradientCard
        tone="peach"
        titleAs="h1"
        title={`${child.firstName} ${child.lastName}`}
        illustration="book"
        meta={<Chip tone="neutral" className="bg-surface/70 text-ink">{child.className ?? "Class not assigned yet"}</Chip>}
      >
        {child.homeroomTeacher && <p className="text-sm text-ink/80">Homeroom teacher: {child.homeroomTeacher}</p>}
      </GradientCard>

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
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <ParentAttendanceSection rows={attendance} firstName={child.firstName} />

      <ParentCareSection studentId={child.id} firstName={child.firstName} />
    </div>
  );
}
