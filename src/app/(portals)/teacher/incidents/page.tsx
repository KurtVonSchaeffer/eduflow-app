import { Plus } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { FilterTabs } from "@/components/ui/filter-tabs";
import { PageHeader } from "@/components/ui/page-header";
import { IncidentFilterForm } from "@/features/incidents/components/IncidentFilterForm";
import { IncidentList } from "@/features/incidents/components/IncidentList";
import { IncidentPagination } from "@/features/incidents/components/IncidentPagination";
import {
  filtersToSearchParams,
  hasActiveFilters,
  INCIDENT_PAGE_SIZE,
  parseTeacherIncidentFilters,
  withQuery,
} from "@/features/incidents/filters";
import { listFilteredIncidents, listIncidentFilterOptions, type IncidentStatus } from "@/features/incidents/queries";
import { plural } from "@/lib/format";

const STATUS_TABS: Array<{ key: IncidentStatus | null; label: string }> = [
  { key: null, label: "All" },
  { key: "draft", label: "Drafts" },
  { key: "submitted", label: "Awaiting review" },
  { key: "rejected", label: "Changes requested" },
  { key: "approved", label: "Shared" },
];

export default async function TeacherIncidentsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const filters = parseTeacherIncidentFilters(await searchParams);
  const [{ rows, total }, options] = await Promise.all([
    listFilteredIncidents(filters, { scope: "teacher", order: "recent" }),
    listIncidentFilterOptions(),
  ]);

  const link = (overrides: Partial<typeof filters>) =>
    withQuery("/teacher/incidents", filtersToSearchParams({ ...filters, page: 1, ...overrides }, {}, { includePage: true }));
  const filtered = hasActiveFilters(filters);

  return (
    <div className="flex flex-col gap-5">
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
      <FilterTabs
        label="Filter incidents"
        items={STATUS_TABS.map((t) => ({ href: link({ status: t.key }), label: t.label, active: filters.status === t.key }))}
      />
      <IncidentFilterForm
        action="/teacher/incidents"
        filters={filters}
        options={options}
        hidden={filters.status ? { status: filters.status } : {}}
        clearHref={link({ q: null, classId: null, grade: null, type: null, from: null, to: null })}
        showClear={filtered}
      />
      <p className="text-sm font-semibold text-ink" role="status" data-testid="incident-count">
        {plural(total, "incident")}
        {filtered ? " match these filters" : ""}
      </p>
      <IncidentList
        incidents={rows}
        hrefBase="/teacher/incidents"
        emptyText={filtered ? "No incidents match these filters." : "Nothing here yet."}
      />
      <IncidentPagination page={filters.page} pageSize={INCIDENT_PAGE_SIZE} total={total} hrefForPage={(page) => link({ page })} />
    </div>
  );
}
