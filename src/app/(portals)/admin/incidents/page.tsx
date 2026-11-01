import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FilterTabs } from "@/components/ui/filter-tabs";
import { PageHeader } from "@/components/ui/page-header";
import { IncidentFilterForm } from "@/features/incidents/components/IncidentFilterForm";
import { IncidentList } from "@/features/incidents/components/IncidentList";
import { IncidentPagination } from "@/features/incidents/components/IncidentPagination";
import {
  ADMIN_STATUSES,
  EXPORT_ROW_CAP,
  filtersToSearchParams,
  hasActiveFilters,
  INCIDENT_PAGE_SIZE,
  parseAdminIncidentFilters,
  withQuery,
} from "@/features/incidents/filters";
import { listFilteredIncidents, listIncidentFilterOptions } from "@/features/incidents/queries";
import { plural } from "@/lib/format";

export default async function AdminIncidentsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { view, filters } = parseAdminIncidentFilters(await searchParams);
  const all = view === "all";
  const [{ rows, total }, options] = await Promise.all([
    listFilteredIncidents(filters, { scope: "admin", order: all ? "recent" : "queue" }),
    listIncidentFilterOptions(),
  ]);

  const viewParams: Record<string, string> = all ? { view: "all" } : {};
  const paramOptions = { defaultStatus: all ? null : ("submitted" as const) };
  const pageHref = (page: number) =>
    withQuery("/admin/incidents", filtersToSearchParams(filters, { ...viewParams, page: page > 1 ? String(page) : undefined }, paramOptions));
  const exportHref = withQuery("/admin/incidents/export", filtersToSearchParams(filters, viewParams, paramOptions));
  const filtered = hasActiveFilters(filters) || (all && filters.status !== null);
  const tooMany = total > EXPORT_ROW_CAP;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Incidents"
        actions={
          total > 0 && !tooMany ? (
            <Button asChild variant="soft">
              {/* A plain link: a file download, not a client-side navigation. */}
              <a href={exportHref} download>
                <Download aria-hidden className="size-4" />
                Export CSV
              </a>
            </Button>
          ) : undefined
        }
      />
      <FilterTabs
        label="Incident view"
        items={[
          { href: "/admin/incidents", label: "Awaiting review", active: !all },
          { href: "/admin/incidents?view=all", label: "All incidents", active: all },
        ]}
      />
      <IncidentFilterForm
        action="/admin/incidents"
        filters={filters}
        options={options}
        statuses={all ? ADMIN_STATUSES : undefined}
        hidden={viewParams}
        clearHref={all ? "/admin/incidents?view=all" : "/admin/incidents"}
        showClear={filtered}
      />
      <div className="flex flex-col gap-1">
        <p className="text-sm font-semibold text-ink" role="status" data-testid="incident-count">
          {plural(total, "incident")}
          {filtered ? " match these filters" : ""}
        </p>
        {tooMany && (
          <p className="text-xs text-ink-muted">
            An export can include up to {EXPORT_ROW_CAP.toLocaleString("en-ZA")} incidents. Narrow the filters to export.
          </p>
        )}
      </div>
      <IncidentList
        incidents={rows}
        hrefBase="/admin/incidents"
        emptyText={filtered ? "No incidents match these filters." : all ? "No incidents yet." : "No incidents awaiting review."}
      />
      <IncidentPagination page={filters.page} pageSize={INCIDENT_PAGE_SIZE} total={total} hrefForPage={pageHref} />
    </div>
  );
}
