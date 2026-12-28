import { notFound } from "next/navigation";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { formatSchoolDate } from "@/features/attendance/logic";
import { formatRand } from "@/features/fees/money";
import { RemoveFundraiserButton } from "@/features/fundraisers/components/RemoveFundraiserButton";
import { getFundraiser } from "@/features/fundraisers/queries";
import { requireRole } from "@/lib/auth";

export default async function AdminFundraiserPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }] = await Promise.all([params, requireRole("admin")]);
  const found = await getFundraiser(id);
  if (!found) notFound();
  const { fundraiser: f, classes } = found;
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <PageHeader
        title={f.name}
        subtitle={`Last day: ${formatSchoolDate(f.lastDay)}`}
        backHref="/admin/fundraisers"
        actions={<RemoveFundraiserButton id={f.id} name={f.name} />}
      />
      <p className="font-headline text-xl font-extrabold text-ink" data-testid="fundraiser-total">{`${formatRand(f.totalCents)} raised of ${formatRand(f.goalCents)}`}</p>
      <p className="text-sm [overflow-wrap:anywhere] whitespace-pre-wrap text-ink">
        <span className="font-semibold">How to pay: </span>
        {f.howToPay}
      </p>
      <DataTable
        caption="Raised by each class"
        rows={classes}
        rowKey={(c) => c.classId}
        empty={<EmptyState illustration="folder" title="No classes yet" />}
        columns={[
          { key: "class", header: "Class", cell: (c) => <span className="font-semibold">{c.className}</span> },
          { key: "raised", header: "Raised", cell: (c) => <span className="tabular-nums">{formatRand(c.totalCents)}</span> },
        ]}
      />
    </div>
  );
}
