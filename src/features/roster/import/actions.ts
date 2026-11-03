"use server";

import { revalidatePath } from "@/lib/revalidate";
import { fail, fromDbError, isActionFailure, ok, type ActionFailure, type ActionResult } from "@/lib/action-result";
import { requireActionRole } from "@/lib/auth";
import { createServerSupabase } from "@/lib/supabase/server";
import { classifyImport, toImportPayload, type ImportPreview } from "./classify";
import { loadImportContext } from "./queries";
import { MAX_IMPORT_BYTES, validateImport, type ImportRow } from "./validate";

export type ImportResult = { created: number; updated: number; unchanged: number; classesCreated: number };

async function readFile(form: FormData): Promise<{ name: string; text: string } | ActionFailure> {
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return fail("Choose a CSV file to upload.");
  if (!/\.csv$/i.test(file.name)) return fail("Upload a .csv file. In Excel or Google Sheets, save or download the sheet as CSV.");
  if (file.size > MAX_IMPORT_BYTES) return fail("The file is larger than 1 MB. Split it into smaller files.");
  return { name: file.name, text: await file.text() };
}

/** Parse, validate and classify the file against the school's current learners and classes. */
async function buildPreview(form: FormData): Promise<{ name: string; preview: ImportPreview; rows: ImportRow[] } | ActionFailure> {
  const file = await readFile(form);
  if (isActionFailure(file)) return file;
  const validated = validateImport(file.text);
  if (!validated.ok) return fail(validated.error);
  const { students, classes } = await loadImportContext(validated.rows.map((r) => r.admissionNumber));
  return { name: file.name, preview: classifyImport(validated.rows, students, classes), rows: validated.rows };
}

export async function previewStudentImport(
  _prev: ActionResult<{ fileName: string; preview: ImportPreview }> | null,
  form: FormData,
): Promise<ActionResult<{ fileName: string; preview: ImportPreview }>> {
  const caller = await requireActionRole("admin");
  if (isActionFailure(caller)) return caller;
  const built = await buildPreview(form);
  if (isActionFailure(built)) return built;
  return ok({ fileName: built.name, preview: built.preview });
}

/** Re-reads and re-validates the same file server-side (the preview is never trusted), then imports it in one transaction. */
export async function confirmStudentImport(_prev: ActionResult<ImportResult> | null, form: FormData): Promise<ActionResult<ImportResult>> {
  const caller = await requireActionRole("admin");
  if (isActionFailure(caller)) return caller;
  const built = await buildPreview(form);
  if (isActionFailure(built)) return built;
  if (built.preview.counts.errors > 0) return fail("The file has errors. Fix them and upload it again. Nothing was imported.");

  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("import_students", { payload: toImportPayload(built.rows) });
  if (error) {
    if (error.code === "22023") return fail(`Nothing was imported: ${error.message}.`);
    return fromDbError(error);
  }

  revalidatePath("/admin/students", "layout");
  revalidatePath("/admin/classes", "layout");
  revalidatePath("/teacher", "layout");
  const counts = (data ?? {}) as { created?: number; updated?: number; unchanged?: number; classes_created?: number };
  return ok({
    created: counts.created ?? 0,
    updated: counts.updated ?? 0,
    unchanged: counts.unchanged ?? 0,
    classesCreated: counts.classes_created ?? 0,
  });
}
