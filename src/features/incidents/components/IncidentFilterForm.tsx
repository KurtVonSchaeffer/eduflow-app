import { ChevronDown, Search, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { GRADE_OPTIONS } from "@/features/classes/grade";
import { CATEGORY_LABEL } from "@/features/grade-views/logic";
import type { IncidentFilters } from "@/features/incidents/filters";
import type { IncidentFilterOptions, IncidentStatus } from "@/features/incidents/queries";
import { INCIDENT_TYPES } from "@/features/incidents/schemas";
import { statusLabel } from "./IncidentStatusBadge";

/**
 * GET filter form for an incidents list. Search stays visible; the other filters sit in a
 * "More filters" disclosure (open whenever one of them is set) so the form fits a 320px screen.
 */
export function IncidentFilterForm({
  action,
  filters,
  options,
  statuses,
  hidden = {},
  clearHref,
  showClear,
}: {
  action: string;
  filters: IncidentFilters;
  options: IncidentFilterOptions;
  /** Statuses offered in the Status select; omit to hide the select (e.g. the review queue). */
  statuses?: readonly IncidentStatus[];
  /** Extra params to keep (e.g. view=all). */
  hidden?: Record<string, string>;
  clearHref: string;
  showClear: boolean;
}) {
  const typeValue = filters.type ? (filters.type.kind === "category" ? filters.type.value : filters.type.id) : "";
  const moreOpen = !!(filters.classId || filters.grade !== null || filters.type || filters.from || filters.to || (statuses && filters.status));

  return (
    <form action={action} method="get" role="search" aria-label="Search and filter incidents" className="flex flex-col gap-3">
      {Object.entries(hidden).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <div className="relative">
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-ink-muted" />
        <Input
          name="q"
          type="search"
          defaultValue={filters.q ?? ""}
          maxLength={100}
          placeholder="Learner name or admission number"
          aria-label="Search by learner"
          className="bg-surface pl-11 shadow-card"
        />
      </div>

      <details open={moreOpen} className="group rounded-card bg-surface shadow-card">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-4 py-2 text-sm font-semibold text-ink [&::-webkit-details-marker]:hidden">
          <span className="inline-flex items-center gap-2">
            <SlidersHorizontal aria-hidden className="size-4" />
            More filters
          </span>
          <ChevronDown aria-hidden className="size-4 transition-transform duration-200 group-open:rotate-180" />
        </summary>
        <div className="grid grid-cols-1 gap-4 px-4 pt-2 pb-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Class">
            <Select name="classId" defaultValue={filters.classId ?? ""}>
              <option value="">All classes</option>
              {options.classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Grade">
            <Select name="grade" defaultValue={filters.grade === null ? "" : filters.grade === 0 ? "R" : String(filters.grade)}>
              <option value="">All grades</option>
              {(options.grades?.length ? options.grades : GRADE_OPTIONS).map((g) => (
                <option key={g.value} value={g.value === 0 ? "R" : String(g.value)}>
                  {g.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Type">
            <Select name="type" defaultValue={typeValue}>
              <option value="">All types</option>
              <optgroup label="Categories">
                {INCIDENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {CATEGORY_LABEL[t]}
                  </option>
                ))}
              </optgroup>
              {options.observationTypes.length > 0 && (
                <optgroup label="Observation types">
                  {options.observationTypes.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </optgroup>
              )}
            </Select>
          </Field>
          {statuses && (
            <Field label="Status">
              <Select name="status" defaultValue={filters.status ?? "all"}>
                <option value="all">All statuses</option>
                {statuses.map((s) => (
                  <option key={s} value={s}>
                    {statusLabel(s)}
                  </option>
                ))}
              </Select>
            </Field>
          )}
          <Field label="From">
            <Input name="from" type="date" defaultValue={filters.from ?? ""} />
          </Field>
          <Field label="To">
            <Input name="to" type="date" defaultValue={filters.to ?? ""} />
          </Field>
        </div>
      </details>

      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit">Apply filters</Button>
        {showClear && (
          <Button asChild variant="ghost">
            <Link href={clearHref}>Clear filters</Link>
          </Button>
        )}
      </div>
    </form>
  );
}
