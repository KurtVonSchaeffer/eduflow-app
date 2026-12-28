import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/page-header";
import { getClassWithStudents, isTaughtBy } from "@/features/classes/queries";
import { formatRand } from "@/features/fees/money";
import { AmountSheet } from "@/features/fundraisers/components/AmountSheet";
import { getFundraiser, listAmounts } from "@/features/fundraisers/queries";
import { requireRole } from "@/lib/auth";

export default async function AmountSheetPage({ params }: { params: Promise<{ id: string; fundraiserId: string }> }) {
  const [{ id, fundraiserId }, me] = await Promise.all([params, requireRole("teacher")]);
  const cls = await getClassWithStudents(id);
  if (!cls || !isTaughtBy(cls, me.id)) notFound();
  const found = await getFundraiser(fundraiserId);
  if (!found) notFound();
  const { fundraiser: f, classes } = found;
  const amounts = await listAmounts(f.id, cls.id);
  const classTotal = classes.find((c) => c.classId === cls.id)?.totalCents ?? 0;
  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <PageHeader title={f.name} subtitle={cls.name} backHref={`/teacher/classes/${cls.id}/fundraisers`} />
      <p className="text-sm text-ink" data-testid="class-total">
        <span className="font-semibold">{`${cls.name} raised ${formatRand(classTotal)}.`}</span>
        {` The whole school raised ${formatRand(f.totalCents)} of ${formatRand(f.goalCents)}.`}
      </p>
      <AmountSheet
        fundraiserId={f.id}
        classId={cls.id}
        readOnly={cls.archived_at !== null}
        learners={cls.students.map((s) => ({ id: s.id, name: `${s.lastName}, ${s.firstName}`, amountCents: amounts.get(s.id) ?? null }))}
      />
    </div>
  );
}
