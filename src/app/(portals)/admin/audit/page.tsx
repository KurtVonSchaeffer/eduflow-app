import Link from "next/link";
import { AUDIT_PAGE_SIZE, listAuditLog } from "@/features/incidents/queries";

/** "incident.approved" → "Incident approved" */
function describe(action: string) {
  const text = action.replace(/[._]/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const entries = await listAuditLog({ page });
  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <h1 className="font-headline font-extrabold text-2xl text-on-surface tracking-tight">Audit log</h1>
      {entries.length === 0 ? (
        <p className="text-sm text-on-surface-variant">No activity recorded yet.</p>
      ) : (
        <table className="w-full text-sm bg-surface-container-lowest rounded-xl overflow-hidden">
          <thead className="text-left text-[11px] uppercase tracking-wider text-on-surface-variant">
            <tr><th className="p-3">When</th><th className="p-3">Who</th><th className="p-3">What</th></tr>
          </thead>
          <tbody className="divide-y divide-outline-variant/10">
            {entries.map((e) => (
              <tr key={e.id}>
                <td className="p-3 whitespace-nowrap text-on-surface-variant">
                  {new Date(e.createdAt).toLocaleString("en-ZA", { dateStyle: "medium", timeStyle: "short" })}
                </td>
                <td className="p-3">{e.actorName}</td>
                <td className="p-3">{describe(e.action)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <nav className="flex justify-between text-xs font-bold uppercase tracking-wider">
        {page > 1 ? <Link href={`/admin/audit?page=${page - 1}`} className="text-primary hover:underline">← Newer</Link> : <span />}
        {entries.length === AUDIT_PAGE_SIZE && <Link href={`/admin/audit?page=${page + 1}`} className="text-primary hover:underline">Older →</Link>}
      </nav>
    </div>
  );
}
