import { attachmentHref } from "@/features/attachments/components/AttachmentList";
import { RemovePhotoButton } from "@/features/attachments/components/RemovePhotoButton";
import type { Attachment } from "@/features/attachments/queries";
import { formatDate } from "@/lib/format";

/** Photos of one learner, newest first. `removableBy`: "all" (admins), a teacher's own id, or null (parents). */
export function LearnerPhotos({ photos, removableBy, emptyText }: { photos: Attachment[]; removableBy: "all" | string | null; emptyText: string }) {
  if (photos.length === 0) return <p className="text-sm text-ink-muted">{emptyText}</p>;
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3" data-testid="learner-photos">
      {photos.map((p) => {
        const date = formatDate(p.createdAt);
        return (
          <li key={p.id} className="flex flex-col gap-1">
            <a
              href={attachmentHref(p.id)}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Open photo from ${date}`}
              className="block aspect-square overflow-hidden rounded-field bg-surface-muted ring-1 ring-line transition hover:ring-ink focus-visible:ring-2 focus-visible:ring-ink"
            >
              {/* The route redirects to a signed URL that next/image cannot optimise. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={attachmentHref(p.id)} alt="" loading="lazy" className="size-full object-cover" />
            </a>
            <div className="flex min-h-11 items-center justify-between gap-1">
              <span className="text-xs text-ink-muted">{date}</span>
              {(removableBy === "all" || (removableBy !== null && p.uploadedBy === removableBy)) && <RemovePhotoButton id={p.id} date={date} />}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
