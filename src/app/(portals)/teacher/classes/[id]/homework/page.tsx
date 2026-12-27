import { notFound } from "next/navigation";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { addDays, sastToday } from "@/features/attendance/logic";
import { getClassWithStudents, isTaughtBy } from "@/features/classes/queries";
import { HomeworkForm } from "@/features/homework/components/HomeworkForm";
import { HomeworkList } from "@/features/homework/components/HomeworkList";
import { RemoveHomeworkButton } from "@/features/homework/components/RemoveHomeworkButton";
import { requireRole } from "@/lib/auth";
import { listHomework } from "@/features/homework/queries";

const PAST_DAYS = 14;

export default async function ClassHomeworkPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, me] = await Promise.all([params, requireRole("teacher")]);
  const cls = await getClassWithStudents(id);
  if (!cls || !isTaughtBy(cls, me.id)) notFound(); // grade heads can read other classes in their grade
  const today = sastToday(new Date());
  const homework = await listHomework(cls.id, addDays(today, -PAST_DAYS));
  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <PageHeader title={`Homework for ${cls.name}`} subtitle="Parents of this class see it as soon as you set it." backHref={`/teacher/classes/${cls.id}`} />
      {!cls.archived_at && <HomeworkForm classId={cls.id} today={today} />}
      <Card title="Current homework">
        {homework.length === 0 ? (
          <p className="text-sm text-ink-muted">No homework due.</p>
        ) : (
          <HomeworkList homework={homework} today={today} actionFor={(h) => <RemoveHomeworkButton id={h.id} title={h.title} />} />
        )}
      </Card>
    </div>
  );
}
