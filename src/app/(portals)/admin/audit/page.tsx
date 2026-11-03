import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { AUDIT_PAGE_SIZE, listAuditLog } from "@/features/incidents/queries";
import { formatDateTime } from "@/lib/format";

/** "incident.approved" → "Incident approved" */
function describe(action: string) {
  const text = action.replace(/[._]/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const entries = await listAuditLog({ page });
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Audit log" subtitle="Key actions are recorded and cannot be edited." />
      <DataTable
        caption="Audit log"
        rows={entries}
        rowKey={(e) => String(e.id)}
        empty={<EmptyState illustration="clipboard" title="No activity recorded yet." />}
        columns={[
          { key: "when", header: "When", cell: (e) => <span className="whitespace-nowrap text-ink-muted">{formatDateTime(e.createdAt)}</span> },
          { key: "who", header: "Who", cell: (e) => e.actorName },
          { key: "what", header: "What", cell: (e) => describe(e.action) },
        ]}
      />
      <nav aria-label="Audit log pages" className="flex justify-between">
        {page > 1 ? <Button asChild variant="soft" size="sm"><Link href={`/admin/audit?page=${page - 1}`}>← Newer</Link></Button> : <span />}
        {entries.length === AUDIT_PAGE_SIZE && <Button asChild variant="soft" size="sm"><Link href={`/admin/audit?page=${page + 1}`}>Older →</Link></Button>}
      </nav>
    </div>
  );
}
