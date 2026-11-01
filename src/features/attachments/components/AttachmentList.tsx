import { FileText } from "lucide-react";
import { formatFileSize, isImageMime } from "@/features/attachments/rules";

export type AttachmentView = { id: string; fileName: string; mimeType: string; sizeBytes: number };

/** Where a file opens: the route checks access, then redirects to a short-lived signed URL. */
export function attachmentHref(id: string, download = false): string {
  return `/attachments/${id}${download ? "?download=1" : ""}`;
}

/**
 * Read-only files: photos as thumbnails, PDFs as file chips. Each opens in a new tab.
 * Renders nothing when there are no files.
 */
export function AttachmentList({ attachments, label = "Files" }: { attachments: AttachmentView[]; label?: string }) {
  if (attachments.length === 0) return null;
  const images = attachments.filter((a) => isImageMime(a.mimeType));
  const files = attachments.filter((a) => !isImageMime(a.mimeType));
  return (
    <div className="flex flex-col gap-2" data-testid="attachment-list">
      <p className="text-xs font-bold tracking-wider text-ink-muted uppercase">{label}</p>
      {images.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {images.map((a) => (
            <li key={a.id} data-testid="attachment-item">
              <a
                href={attachmentHref(a.id)}
                target="_blank"
                rel="noopener noreferrer"
                className="block size-24 overflow-hidden rounded-field bg-surface-muted ring-1 ring-line transition hover:ring-ink focus-visible:ring-2 focus-visible:ring-ink"
                aria-label={`Open photo ${a.fileName}`}
                title={a.fileName}
              >
                {/* The route redirects to a signed URL that next/image cannot optimise. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={attachmentHref(a.id)} alt={a.fileName} loading="lazy" className="size-full object-cover" />
              </a>
            </li>
          ))}
        </ul>
      )}
      {files.length > 0 && (
        <ul className="flex flex-col gap-2">
          {files.map((a) => (
            <li key={a.id} data-testid="attachment-item" className="min-w-0">
              <a
                href={attachmentHref(a.id)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-full bg-surface-muted px-4 text-sm font-semibold text-ink transition hover:bg-line focus-visible:outline-2 focus-visible:outline-ink"
              >
                <FileText aria-hidden className="size-4 shrink-0" />
                <span className="truncate">{a.fileName}</span>
                <span className="shrink-0 text-xs font-medium text-ink-muted">{formatFileSize(a.sizeBytes)}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
