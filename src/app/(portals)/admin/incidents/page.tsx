import Link from "next/link";
import { IncidentList } from "@/features/incidents/components/IncidentList";
import { listReviewQueue, listSchoolIncidents } from "@/features/incidents/queries";

export default async function AdminIncidentsPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const { view } = await searchParams;
  const all = view === "all";
  const incidents = all ? await listSchoolIncidents("all") : await listReviewQueue();
  const tab = (key: string, label: string, active: boolean) => (
    <Link
      href={key ? `/admin/incidents?view=${key}` : "/admin/incidents"}
      className={`text-xs font-bold uppercase tracking-wider px-3 py-2 rounded-lg ${active ? "bg-primary text-white" : "text-on-surface-variant"}`}
    >
      {label}
    </Link>
  );
  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <h1 className="font-headline font-extrabold text-2xl text-on-surface tracking-tight">Incidents</h1>
      <nav className="flex gap-2">
        {tab("", "Awaiting review", !all)}
        {tab("all", "All incidents", all)}
      </nav>
      <IncidentList incidents={incidents} hrefBase="/admin/incidents" emptyText={all ? "No incidents yet." : "No incidents awaiting review."} />
    </div>
  );
}
