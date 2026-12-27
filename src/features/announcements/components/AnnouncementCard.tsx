import { Pin } from "lucide-react";
import type { ReactNode } from "react";
import { Chip } from "@/components/ui/chip";
import { audienceLabel } from "@/features/announcements/audience";
import { AttachmentList } from "@/features/attachments/components/AttachmentList";
import type { Announcement } from "@/features/announcements/queries";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";
import { getT } from "@/lib/i18n/server";

/**
 * One announcement. The body is plain text rendered by React (escaped), with its
 * line breaks kept. Pinned announcements sit on a soft peach surface.
 */
export async function AnnouncementCard({
  announcement: a,
  headingAs: Heading = "h3",
  clamp = false,
  meta,
  actions,
}: {
  announcement: Announcement;
  headingAs?: "h2" | "h3";
  /** Shorten long bodies (dashboards); the full text is on the announcements page. */
  clamp?: boolean;
  /** Extra facts for staff, shown under the body (e.g. how many parents have seen it). */
  meta?: ReactNode;
  actions?: ReactNode;
}) {
  const t = await getT();
  return (
    <article
      className={cn("flex flex-col gap-3 rounded-card p-5 shadow-card sm:p-6", a.pinned ? "bg-peach-from" : "bg-surface")}
      data-testid="announcement"
    >
      <div className="flex flex-wrap items-center gap-2">
        {a.pinned && (
          <Chip tone="peach" icon={Pin} className="bg-surface/70">
            {t("Pinned")}
          </Chip>
        )}
        <Chip tone="neutral" className={cn(a.pinned && "bg-surface/70 text-ink")}>{audienceLabel(a, t)}</Chip>
        <time dateTime={a.createdAt} className="text-xs font-medium text-ink-muted">
          {formatDate(a.createdAt, t.language)}
        </time>
      </div>
      <Heading className="font-headline text-lg leading-snug font-extrabold break-words text-ink">{a.title}</Heading>
      <p className={cn("text-sm leading-relaxed break-words whitespace-pre-line text-ink", clamp && "line-clamp-4")}>{a.body}</p>
      <AttachmentList attachments={a.attachments} />
      {meta && <div className="flex flex-wrap items-center gap-2">{meta}</div>}
      {actions && <div className="flex flex-wrap gap-2 pt-1">{actions}</div>}
    </article>
  );
}
