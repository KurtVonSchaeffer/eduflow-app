import { prepareAttachmentUpload, registerAttachment, type AttachmentTarget } from "@/features/attachments/actions";
import type { Attachment } from "@/features/attachments/queries";
import { sniffMimeType, uploadProblem, WRONG_TYPE } from "@/features/attachments/rules";
import { createBrowserSupabase } from "@/lib/supabase/browser";

/**
 * Browser side of an upload (see actions.ts for the three steps). `count` is how many files the
 * item already has. Returns the saved file, or a message saying what went wrong.
 */
export async function uploadAttachment(target: AttachmentTarget, file: File, count: number): Promise<Attachment | string> {
  const problem = uploadProblem(file, count);
  if (problem) return problem;
  const mime = sniffMimeType(new Uint8Array(await file.slice(0, 16).arrayBuffer()));
  if (!mime) return WRONG_TYPE;
  const prepared = await prepareAttachmentUpload(target, { name: file.name, size: file.size, mime });
  if (!prepared.ok) return prepared.error;
  const { error } = await createBrowserSupabase()
    .storage.from("attachments")
    .upload(prepared.data.path, file, { contentType: mime, upsert: false });
  if (error) return "The file did not upload. Please try again.";
  const saved = await registerAttachment(target, prepared.data.path, file.name);
  return saved.ok ? saved.data : saved.error;
}

const PHOTO_MAX_SIDE = 1600;

/**
 * Redraws a photo as a JPEG at most 1600 px wide or high; null when it can't be read. Phone photos
 * are often over the 5 MB limit, and redrawing also drops hidden details such as where it was taken.
 */
export async function shrinkPhoto(file: File): Promise<File | null> {
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return null;
  const scale = Math.min(1, PHOTO_MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) return null;
  context.fillStyle = "#fff"; // JPEG has no transparency
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
  return blob && new File([blob], `${file.name.replace(/\.[^.]+$/, "") || "photo"}.jpg`, { type: "image/jpeg" });
}
