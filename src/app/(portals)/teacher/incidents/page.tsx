import { Plus } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { IncidentList } from "@/features/incidents/components/IncidentList";
import { listTeacherIncidents, type IncidentStatus } from "@/features/incidents/queries";
import { cn } from "@/lib/cn";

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
    <div>
      <PageHeader
        title="Incidents"
        actions={
          <Button asChild size="sm">
            <Link href="/teacher/incidents/new">
              <Plus aria-hidden className="size-4" />
              Log incident
            </Link>
          </Button>
        }
      />
      <nav aria-label="Filter incidents" className="-mx-4 mb-5 overflow-x-auto px-4">
        <ul className="flex w-max gap-2">
          {FILTERS.map((f) => (
            <li key={f.key}>
              <Link
                href={f.key === "all" ? "/teacher/incidents" : `/teacher/incidents?status=${f.key}`}
                aria-current={filter === f.key ? "page" : undefined}
                className={cn(
                  "inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold whitespace-nowrap transition",
                  filter === f.key ? "bg-ink text-white" : "bg-surface text-ink-muted shadow-card hover:text-ink",
                )}
              >
                {f.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <IncidentList incidents={incidents} hrefBase="/teacher/incidents" emptyText="Nothing here yet." />
    </div>
  );
}
