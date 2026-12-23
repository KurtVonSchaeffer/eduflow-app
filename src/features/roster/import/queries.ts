import "server-only";
import { createServerSupabase } from "@/lib/supabase/server";
import type { ExistingClass, ExistingStudent } from "./classify";

const CHUNK = 200; // keeps each .in() filter well inside URL limits
const PAGE = 1000; // PostgREST max_rows

/** Learners of the caller's school (RLS) whose admission numbers appear in the file, plus all its classes. */
export async function loadImportContext(admissionNumbers: string[]): Promise<{ students: ExistingStudent[]; classes: ExistingClass[] }> {
  const supabase = await createServerSupabase();
  const unique = [...new Set(admissionNumbers.filter(Boolean))];

  const students: ExistingStudent[] = [];
  for (let i = 0; i < unique.length; i += CHUNK) {
    const { data, error } = await supabase
      .from("students")
      .select("id, admission_number, first_name, last_name, class_id, status")
      .in("admission_number", unique.slice(i, i + CHUNK));
    if (error) throw error;
    for (const s of data ?? []) {
      const { data: dob } = await supabase.rpc("student_date_of_birth", { p_student: s.id });
      students.push({
        admissionNumber: s.admission_number,
        firstName: s.first_name,
        lastName: s.last_name,
        dateOfBirth: dob ?? null,
        classId: s.class_id,
        status: s.status,
      });
    }
  }

  const classes: ExistingClass[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("classes")
      .select("id, name, academic_year, created_at")
      .is("archived_at", null)
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) throw error;
    for (const c of data ?? []) classes.push({ id: c.id, name: c.name, academicYear: c.academic_year, createdAt: c.created_at });
    if ((data?.length ?? 0) < PAGE) break;
  }

  return { students, classes };
}
