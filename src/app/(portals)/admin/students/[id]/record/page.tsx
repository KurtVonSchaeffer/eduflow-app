import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { sastToday } from "@/features/attendance/logic";
import { LearnerRecord } from "@/features/discipline/components/LearnerRecord";
import { getLearnerRecord } from "@/features/discipline/queries";
import { parsePeriod, periodLabel } from "@/features/discipline/record";
import { PrintButton } from "@/features/marks/components/PrintButton";
import { getStudent } from "@/features/roster/queries";
import { getSchool } from "@/features/schools/queries";
import { requireRole } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";

type RecordPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** Everything on file about one learner's conduct, in date order, to read or print for a hearing. */
export default async function LearnerRecordPage({ params, searchParams }: RecordPageProps) {
  const [{ id }, query, me] = await Promise.all([params, searchParams, requireRole("admin")]);
  const student = await getStudent(id); // RLS: the admin's own school
  if (!student) notFound();
  const now = new Date();
  const period = parsePeriod(query, sastToday(now));
  const [entries, school] = await Promise.all([getLearnerRecord(student.id, period), me.school_id ? getSchool(me.school_id) : null]);
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <PageHeader
        title={`${student.first_name} ${student.last_name}`}
        subtitle={`${school?.name ?? "School"} learner record, ${periodLabel(period)}. Admission number ${student.admission_number}. ${student.className ?? "No class"}.`}
        backHref={`/admin/students/${student.id}`}
      />
      <form className="flex flex-wrap items-end gap-3 print:hidden">
        <Field label="From"><Input name="from" type="date" defaultValue={period.from} /></Field>
        <Field label="To"><Input name="to" type="date" defaultValue={period.to} /></Field>
        <Button type="submit" variant="soft">Show</Button>
      </form>
      <Card>
        <LearnerRecord entries={entries} />
      </Card>
      <p className="text-sm text-ink-muted">
        {`Made by ${me.full_name} on ${formatDateTime(now)}. Days marked present and reports still being written are not listed.`}
      </p>
      <PrintButton />
    </div>
  );
}
