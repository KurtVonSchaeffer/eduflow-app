import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export type Column<T> = { key: string; header: string; cell: (row: T) => ReactNode; className?: string; hideOnMobile?: boolean };

/**
 * One table, two layouts: a normal table from `md`; below it each row becomes a
 * stacked card with header labels (via data-label), so content exists once in the DOM.
 * Explicit row/cell roles keep table semantics when the mobile layout changes `display`.
 */
export function DataTable<T>({ columns, rows, rowKey, empty, caption }: { columns: Column<T>[]; rows: T[]; rowKey: (row: T) => string; empty: ReactNode; caption: string }) {
  if (rows.length === 0) return <>{empty}</>;
  return (
    <div className="md:overflow-hidden md:rounded-card md:bg-surface md:shadow-card">
      <table className="block w-full border-separate md:table border-spacing-y-3 text-sm md:border-spacing-0">
        <caption className="sr-only">{caption}</caption>
        <thead className="sr-only md:not-sr-only">
          <tr>
            {columns.map((c) => (
              <th key={c.key} scope="col" className={cn("bg-surface-muted px-5 py-3.5 text-left text-xs font-semibold tracking-wide text-ink-muted uppercase", c.className)}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="block md:table-row-group">
          {rows.map((row) => (
            <tr key={rowKey(row)} role="row" className="block rounded-card bg-surface p-4 shadow-card transition-colors md:table-row md:rounded-none md:p-0 md:shadow-none md:hover:bg-surface-muted/60">
              {columns.map((c) => (
                <td
                  key={c.key}
                  role="cell"
                  data-label={c.header}
                  className={cn(
                    "flex items-start justify-between gap-4 py-1.5 text-ink before:shrink-0 before:text-xs before:font-semibold before:text-ink-muted before:content-[attr(data-label)] md:table-cell md:border-t md:border-line md:px-5 md:py-3.5 md:align-middle md:before:content-none",
                    c.hideOnMobile && "hidden",
                    c.className,
                  )}
                >
                  <div className="min-w-0 text-right [overflow-wrap:anywhere] md:text-left">{c.cell(row)}</div>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
