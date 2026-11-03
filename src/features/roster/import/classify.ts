import type { ImportRow } from "./validate";

/**
 * Preview classification. Mirrors import_students() in the database:
 * - active (not archived) classes match by name (case-insensitive), newest academic year first; a missing class is created;
 * - learners match by admission number; a blank date of birth or class keeps the current value;
 * - status is never changed (withdrawn learners stay withdrawn).
 */
export type ExistingStudent = {
  admissionNumber: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string | null;
  classId: string | null;
  status: "active" | "withdrawn";
};
export type ExistingClass = { id: string; name: string; academicYear: string | null; createdAt: string };

export type RowAction = "new" | "update" | "unchanged" | "error";
export type PreviewRow = ImportRow & { action: RowAction; newClass: boolean; withdrawn: boolean };
export type ImportCounts = { new: number; updated: number; unchanged: number; errors: number };
export type ImportPreview = { rows: PreviewRow[]; counts: ImportCounts; newClasses: string[] };

const key = (name: string) => name.trim().toLowerCase();

function classResolver(classes: ExistingClass[]) {
  const byName = new Map<string, ExistingClass>();
  const newest = [...classes].sort(
    (a, b) =>
      // academic year desc, nulls last; then created desc
      (a.academicYear === null ? 1 : 0) - (b.academicYear === null ? 1 : 0) ||
      (b.academicYear ?? "").localeCompare(a.academicYear ?? "") ||
      b.createdAt.localeCompare(a.createdAt),
  );
  for (const c of newest) if (!byName.has(key(c.name))) byName.set(key(c.name), c);
  return (name: string) => byName.get(key(name)) ?? null;
}

export function classifyImport(rows: ImportRow[], students: ExistingStudent[], classes: ExistingClass[]): ImportPreview {
  const findClass = classResolver(classes);
  const byAdmission = new Map(students.map((s) => [s.admissionNumber, s]));

  // A class created by the import gets one grade; different grades for it are an error.
  const newClassGrades = new Map<string, Set<number>>();
  const newClassNames = new Map<string, string>();
  for (const r of rows) {
    if (!r.className || findClass(r.className)) continue;
    const k = key(r.className);
    if (!newClassNames.has(k)) newClassNames.set(k, r.className);
    const grades = newClassGrades.get(k) ?? new Set<number>();
    if (r.grade !== null) grades.add(r.grade);
    newClassGrades.set(k, grades);
  }

  const counts: ImportCounts = { new: 0, updated: 0, unchanged: 0, errors: 0 };
  const preview = rows.map((r): PreviewRow => {
    const errors = [...r.errors];
    const existingClass = r.className ? findClass(r.className) : null;
    const newClass = !!r.className && !existingClass;
    if (newClass && (newClassGrades.get(key(r.className!))?.size ?? 0) > 1) {
      errors.push(`${newClassNames.get(key(r.className!))} is given more than one grade in this file.`);
    }
    const student = byAdmission.get(r.admissionNumber);
    let action: RowAction;
    if (errors.length) action = "error";
    else if (!student) action = "new";
    else {
      const sameClass = newClass ? false : (existingClass?.id ?? student.classId) === student.classId;
      const same =
        student.firstName === r.firstName &&
        student.lastName === r.lastName &&
        (r.dateOfBirth ?? student.dateOfBirth) === student.dateOfBirth &&
        sameClass;
      action = same ? "unchanged" : "update";
    }
    counts[action === "error" ? "errors" : action === "update" ? "updated" : action]++;
    return { ...r, errors, action, newClass, withdrawn: student?.status === "withdrawn" };
  });

  return { rows: preview, counts, newClasses: [...newClassNames.values()] };
}

/** The import_students() payload. Only call with rows that have no errors. */
export function toImportPayload(rows: ImportRow[]) {
  return rows.map((r) => ({
    admission_number: r.admissionNumber,
    first_name: r.firstName,
    last_name: r.lastName,
    date_of_birth: r.dateOfBirth,
    class_name: r.className,
    grade: r.grade,
  }));
}
