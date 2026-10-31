import Link from "next/link";
import { IncidentList } from "@/features/incidents/components/IncidentList";
import { listTeacherIncidents, type IncidentStatus } from "@/features/incidents/queries";
import { primaryButtonClass } from "@/components/ui/form-styles";

const FILTERS: Array<{ key: IncidentStatus | "all"; label: string }> = [
  { key: "all", label: "All" },
  { key: "draft", label: "Drafts" },
  { key: "submitted", label: "Awaiting review" },
  { key: "rejected", label: "Changes requested" },
  { key: "approved", label: "Shared" },
];

export default async function TeacherIncidentsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  const filter = FILTERS.find((f) => f.key === status)?.key ?? "all";
  const incidents = await listTeacherIncidents(filter);
  return (
    <div className="max-w-3xl mx-auto px-6 py-8 space-y-6">
      <header className="flex items-center justify-between">
        <h1 className="font-headline font-extrabold text-2xl text-on-surface tracking-tight">Incidents</h1>
        <Link href="/teacher/incidents/new" className={primaryButtonClass}>Log incident</Link>
      </header>
      <nav className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link
            key={f.key}
            href={f.key === "all" ? "/teacher/incidents" : `/teacher/incidents?status=${f.key}`}
            className={`text-xs font-bold uppercase tracking-wider px-3 py-2 rounded-lg ${filter === f.key ? "bg-primary text-white" : "text-on-surface-variant"}`}
          >
            {f.label}
          </Link>
        ))}
      </nav>
      <IncidentList incidents={incidents} hrefBase="/teacher/incidents" emptyText="Nothing here yet." />
    </div>
  );
}
