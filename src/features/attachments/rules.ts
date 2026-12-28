/**
 * Attachment rules shared by the server actions, the upload field and the tests:
 * JPEG, PNG, WebP or PDF; at most 5 MB each; at most 5 per incident or announcement.
 * Photos sent straight to a learner's parents ("learner") are images only, with no limit of 5.
 * The type is decided by the file's first bytes, never by its name or the browser's guess.
 */

export const ATTACHMENT_MAX_BYTES = 5 * 1024 * 1024;
export const ATTACHMENT_MAX_COUNT = 5;

export const ATTACHMENT_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"] as const;
export type AttachmentMime = (typeof ATTACHMENT_MIME_TYPES)[number];

export const ATTACHMENT_KINDS = ["incident", "announcement", "learner"] as const;
export type AttachmentKind = (typeof ATTACHMENT_KINDS)[number];

/** For the file picker's `accept` (a hint only; the server checks the bytes). */
export const ATTACHMENT_ACCEPT = ".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf";

const EXTENSION: Record<AttachmentMime, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

export const ATTACHMENT_RULES_TEXT = "Photos (JPEG, PNG or WebP) or PDFs, up to 5 MB each, 5 files at most.";

export function isAttachmentMime(value: string): value is AttachmentMime {
  return (ATTACHMENT_MIME_TYPES as readonly string[]).includes(value);
}

export function isImageMime(value: string): boolean {
  return value.startsWith("image/");
}

function startsWith(bytes: Uint8Array, signature: number[], offset = 0): boolean {
  if (bytes.length < offset + signature.length) return false;
  return signature.every((b, i) => bytes[offset + i] === b);
}

/**
 * The file's real type from its magic bytes, or null when it is none of the allowed types.
 * JPEG FF D8 FF · PNG 89 50 4E 47 0D 0A 1A 0A · WebP "RIFF" ???? "WEBP" · PDF "%PDF-".
 */
export function sniffMimeType(bytes: Uint8Array): AttachmentMime | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)) return "image/webp";
  if (startsWith(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) return "application/pdf";
  return null;
}

/** The last path segment of a browser-supplied name (some browsers send "C:\fakepath\x.png"). */
function baseName(name: string): string {
  const parts = name.split(/[\\/]/);
  return parts[parts.length - 1] ?? "";
}

/**
 * The name people see: the base name without control characters, squeezed spaces,
 * at most 120 characters (keeping the extension), or "file" when nothing is left.
 */
export function displayFileName(name: string): string {
  const cleaned = baseName(name).replace(/[\u0000-\u001f\u007f-\u009f]/g, "").replace(/\s+/g, " ").trim();
  if (!cleaned) return "file";
  return truncateKeepingExtension(cleaned, 120);
}

function truncateKeepingExtension(name: string, max: number): string {
  const chars = Array.from(name);
  if (chars.length <= max) return name;
  const dot = name.lastIndexOf(".");
  const ext = dot > 0 ? Array.from(name.slice(dot)) : [];
  if (ext.length > 0 && ext.length <= 10) {
    return chars.slice(0, max - ext.length).join("").replace(/[ .-]+$/, "") + ext.join("");
  }
  return chars.slice(0, max).join("");
}

/**
 * A storage-safe name: ASCII letters, digits, dot, dash and underscore only, no leading dots,
 * at most 100 characters, ending in the extension of the file's real type.
 */
export function safeFileName(name: string, mime: AttachmentMime): string {
  return storageName(name, EXTENSION[mime]);
}

/** `safeFileName` for any extension (without its dot). */
export function storageName(name: string, extension: string): string {
  const base = displayFileName(name).replace(/^[.\s]+/, "");
  const dot = base.lastIndexOf(".");
  const stem = dot > 0 ? base.slice(0, dot) : base;
  const ascii = stem
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/\.{2,}/g, ".")
    .replace(/^[.-]+|[.-]+$/g, "");
  const ext = `.${extension}`;
  const trimmed = (ascii || "file").slice(0, 100 - ext.length).replace(/[.-]+$/, "") || "file";
  return `${trimmed}${ext}`;
}

/** Storage path: {school_id}/{incident|announcement|learner}/{item id}/{uuid}-{safe name}. */
export function attachmentPath(schoolId: string, kind: AttachmentKind, itemId: string, uuid: string, safeName: string): string {
  return `${schoolId}/${kind}/${itemId}/${uuid}-${safeName}`;
}

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const PATH = new RegExp(`^(${UUID})/(${ATTACHMENT_KINDS.join("|")})/(${UUID})/${UUID}-[A-Za-z0-9._-]{1,100}$`);

/** True when the path is well-formed and sits in this school's folder for this item. */
export function isPathFor(path: string, schoolId: string, kind: AttachmentKind, itemId: string): boolean {
  const m = PATH.exec(path);
  return !!m && m[1] === schoolId && m[2] === kind && m[3] === itemId;
}

/** Why a file can't be added, or null. `existing` is how many files the item already has. */
export function uploadProblem(file: { size: number }, existing: number): string | null {
  if (existing >= ATTACHMENT_MAX_COUNT) return `You can add up to ${ATTACHMENT_MAX_COUNT} files.`;
  if (file.size <= 0) return "That file is empty.";
  if (file.size > ATTACHMENT_MAX_BYTES) return "That file is bigger than 5 MB.";
  return null;
}

export const NOT_A_PHOTO = "Only photos can be sent.";
export const WRONG_TYPE = "Only photos (JPEG, PNG or WebP) and PDFs can be added.";

/** "1.2 MB", "340 KB". */
export function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** Where a file opens: the route checks access, then redirects to a short-lived signed URL. */
export function attachmentHref(id: string, download = false): string {
  return `/attachments/${id}${download ? "?download=1" : ""}`;
}
