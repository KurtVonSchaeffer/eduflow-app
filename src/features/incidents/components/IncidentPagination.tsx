import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

/** Previous/next links for a paged incidents list; hidden when everything fits on one page. */
export function IncidentPagination({
  page,
  pageSize,
  total,
  hrefForPage,
}: {
  page: number;
  pageSize: number;
  total: number;
  hrefForPage: (page: number) => string;
}) {
  const lastPage = Math.max(1, Math.ceil(total / pageSize));
  if (lastPage === 1 && page === 1) return null;
  const hasPrev = page > 1;
  const hasNext = page < lastPage;
  return (
    <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-3">
      {hasPrev ? (
        <Button asChild variant="soft">
          <Link href={hrefForPage(Math.min(page - 1, lastPage))} rel="prev">
            <ChevronLeft aria-hidden className="size-4" />
            Previous
          </Link>
        </Button>
      ) : (
        <span />
      )}
      <p className="text-sm text-ink-muted">
        Page {page} of {lastPage}
      </p>
      {hasNext ? (
        <Button asChild variant="soft">
          <Link href={hrefForPage(page + 1)} rel="next">
            Next
            <ChevronRight aria-hidden className="size-4" />
          </Link>
        </Button>
      ) : (
        <span />
      )}
    </nav>
  );
}
