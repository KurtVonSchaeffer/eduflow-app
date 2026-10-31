import { FilterTabs } from "@/components/ui/filter-tabs";
import { PageHeader } from "@/components/ui/page-header";
import { IncidentList } from "@/features/incidents/components/IncidentList";
import { listReviewQueue, listSchoolIncidents } from "@/features/incidents/queries";

export default async function AdminIncidentsPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const { view } = await searchParams;
  const all = view === "all";
  const incidents = all ? await listSchoolIncidents("all") : await listReviewQueue();
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Incidents" />
      <FilterTabs
        label="Incident view"
        items={[
          { href: "/admin/incidents", label: "Awaiting review", active: !all },
          { href: "/admin/incidents?view=all", label: "All incidents", active: all },
        ]}
      />
      <IncidentList incidents={incidents} hrefBase="/admin/incidents" emptyText={all ? "No incidents yet." : "No incidents awaiting review."} />
    </div>
  );
}
