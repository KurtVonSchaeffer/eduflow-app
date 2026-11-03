"use client";

import { FileText, ImageIcon, Paperclip, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox, FormError } from "@/components/ui/field";
import { IconButton } from "@/components/ui/icon-button";
import {
  prepareAttachmentUpload,
  registerAttachment,
  removeAttachment,
  setAttachmentShared,
  type AttachmentTarget,
} from "@/features/attachments/actions";
import { attachmentHref } from "@/features/attachments/components/AttachmentList";
import {
  ATTACHMENT_ACCEPT,
  ATTACHMENT_MAX_COUNT,
  ATTACHMENT_RULES_TEXT,
  formatFileSize,
  isImageMime,
  sniffMimeType,
  uploadProblem,
  WRONG_TYPE,
} from "@/features/attachments/rules";
import { createBrowserSupabase } from "@/lib/supabase/browser";

export type ManagedAttachment = {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  sharedWithParents: boolean;
  uploadedBy: string | null;
};

/**
 * Files on one incident or announcement, with optional upload, remove and "Share with parents".
 * The database decides again on every change; these flags only decide what is offered.
 */
export function AttachmentManager({
  target,
  initial,
  canUpload,
  canShare = false,
  removableBy,
}: {
  target: AttachmentTarget;
  initial: ManagedAttachment[];
  canUpload: boolean;
  /** Admins on incidents. */
  canShare?: boolean;
  /** "all" (admins), a profile id (the uploading teacher's own files) or null (no removing). */
  removableBy: "all" | string | null;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const canRemove = (f: ManagedAttachment) => removableBy === "all" || (removableBy !== null && f.uploadedBy === removableBy);
  const full = files.length >= ATTACHMENT_MAX_COUNT;

  async function uploadOne(file: File, count: number): Promise<ManagedAttachment | string> {
    const problem = uploadProblem(file, count);
    if (problem) return problem;
    const mime = sniffMimeType(new Uint8Array(await file.slice(0, 16).arrayBuffer()));
    if (!mime) return WRONG_TYPE;
    const prepared = await prepareAttachmentUpload(target, { name: file.name, size: file.size, mime });
    if (!prepared.ok) return prepared.error;
    const { error: uploadError } = await createBrowserSupabase()
      .storage.from("attachments")
      .upload(prepared.data.path, file, { contentType: mime, upsert: false });
    if (uploadError) return "The file did not upload. Please try again.";
    const saved = await registerAttachment(target, prepared.data.path, file.name);
    return saved.ok ? saved.data : saved.error;
  }

  async function onPick(list: FileList | null) {
    const picked = Array.from(list ?? []);
    if (input.current) input.current.value = "";
    if (picked.length === 0) return;
    setError(null);
    setUploading(true);
    let count = files.length;
    const problems: string[] = [];
    for (const file of picked) {
      const result = await uploadOne(file, count);
      if (typeof result === "string") {
        problems.push(`${file.name}: ${result}`);
      } else {
        count += 1;
        setFiles((current) => [...current, result]);
      }
    }
    setUploading(false);
    if (problems.length) setError(problems.join(" "));
    startTransition(() => router.refresh());
  }

  async function onRemove(f: ManagedAttachment) {
    if (!window.confirm(`Remove ${f.fileName}?`)) return;
    setBusyId(f.id);
    const result = await removeAttachment(f.id);
    setBusyId(null);
    if (!result.ok) return setError(result.error);
    setError(null);
    setFiles((current) => current.filter((x) => x.id !== f.id));
    startTransition(() => router.refresh());
  }

  async function onShare(f: ManagedAttachment, shared: boolean) {
    // Tick at once (a controlled checkbox would otherwise snap back until the save returns); undo on failure.
    const setShared = (value: boolean) =>
      setFiles((current) => current.map((x) => (x.id === f.id ? { ...x, sharedWithParents: value } : x)));
    setShared(shared);
    setBusyId(f.id);
    const result = await setAttachmentShared(f.id, shared);
    setBusyId(null);
    if (!result.ok) {
      setShared(!shared);
      return setError(result.error);
    }
    setError(null);
    startTransition(() => router.refresh());
  }

  return (
    <div className="flex flex-col gap-3" data-testid="attachment-manager">
      {files.length === 0 ? (
        <p className="text-sm text-ink-muted">No files yet.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {files.map((f) => {
            const Icon = isImageMime(f.mimeType) ? ImageIcon : FileText;
            return (
              <li
                key={f.id}
                data-testid="attachment-item"
                className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-field bg-surface-muted py-1 pr-1 pl-4"
              >
                <a
                  href={attachmentHref(f.id)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-sm font-semibold text-ink hover:underline"
                >
                  <Icon aria-hidden className="size-4 shrink-0" />
                  <span className="truncate">{f.fileName}</span>
                  <span className="shrink-0 text-xs font-medium text-ink-muted">{formatFileSize(f.sizeBytes)}</span>
                </a>
                <div className="flex items-center gap-1">
                  {canShare && (
                    <Checkbox
                      checked={f.sharedWithParents}
                      disabled={busyId === f.id}
                      onChange={(e) => onShare(f, e.target.checked)}
                      className="pr-2"
                      // aria-label, not an sr-only span: Chrome pads out-of-flow spans with spaces in the name.
                      aria-label={`Share with parents: ${f.fileName}`}
                      label="Share with parents"
                    />
                  )}
                  {canRemove(f) && (
                    <IconButton
                      label={`Remove ${f.fileName}`}
                      icon={Trash2}
                      variant="ghost"
                      disabled={busyId === f.id}
                      onClick={() => onRemove(f)}
                    />
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {canUpload && (
        <div className="flex flex-col gap-1">
          <input
            ref={input}
            type="file"
            accept={ATTACHMENT_ACCEPT}
            multiple
            hidden
            data-testid="attachment-input"
            onChange={(e) => onPick(e.target.files)}
          />
          <Button
            type="button"
            variant="soft"
            className="self-start"
            loading={uploading}
            disabled={full}
            onClick={() => input.current?.click()}
          >
            <Paperclip aria-hidden className="size-4" />
            {uploading ? "Adding" : "Add photo or PDF"}
          </Button>
          <p className="text-xs text-ink-muted">{full ? `This has the most files allowed (${ATTACHMENT_MAX_COUNT}). Remove one to add another.` : ATTACHMENT_RULES_TEXT}</p>
        </div>
      )}
      <FormError message={error ?? undefined} />
    </div>
  );
}
