import { readFileSync } from "node:fs";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { test, expect } from "@playwright/test";
import * as seedIds from "./seed-ids";
import { SEED, SEED_TOTP_SECRET } from "./seed-ids";
import { resetDb } from "./helpers";
import { totp } from "./totp";

test.beforeAll(() => resetDb());

function loadEnv() {
  try {
    for (const line of readFileSync(".env.local", "utf8").split("\n")) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
    }
  } catch {
    /* CI writes .env.local; local runs may already export the vars. */
  }
}

function env() {
  loadEnv();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) throw new Error("Supabase public env is missing");
  return { url, anon };
}

async function signIn(email: string, password = "Password123!") {
  const { url, anon } = env();
  const client = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
  const riversideAdmin = riversideTenant()?.emails.admin ?? null;
  if (email === SEED.emails.admin || email === SEED.emails.superAdmin || email === riversideAdmin) {
    const { data: factors } = await client.auth.mfa.listFactors();
    const factor = factors?.totp[0];
    if (!factor) throw new Error(`${email} has no TOTP factor`);
    const { error: mfaError } = await client.auth.mfa.challengeAndVerify({ factorId: factor.id, code: totp(SEED_TOTP_SECRET) });
    if (mfaError) throw mfaError;
  }
  return client;
}

type RiversideSeed = {
  school: string;
  emails: { admin: string; teacher2: string };
  classes: { grade4: string; grade10: string };
  students: { id: string }[];
};

function riversideTenant(): RiversideSeed | undefined {
  return (seedIds as { RVP?: RiversideSeed }).RVP;
}

async function gradeModelReady(client: SupabaseClient) {
  const { error } = await client.rpc("list_school_grades", { p_active_only: true });
  if (!error) return true;
  return !/could not find the function|schema cache|does not exist/i.test(error.message);
}

test("grade helpers stay inside the caller's school", async () => {
  const RVP = riversideTenant();
  test.skip(!RVP, "PR 1 grade helpers are not installed");
  if (!RVP) return;
  const teacher = await signIn(SEED.emails.teacher);
  test.skip(!(await gradeModelReady(teacher)), "PR 1 grade helpers are not installed");

  const scope = await teacher.rpc("user_scope");
  expect(scope.error).toBeNull();
  const classIds = (scope.data?.class_ids ?? []) as string[];
  expect(classIds).not.toContain(RVP.classes.grade4);
  expect(classIds).not.toContain(RVP.classes.grade10);

  const grades = await teacher.rpc("list_school_grades", { p_active_only: false });
  expect(grades.error).toBeNull();
  expect((grades.data ?? []).every((g: { school_id: string }) => g.school_id === SEED.school)).toBe(true);

  const otherClass = await teacher.rpc("can_view_class", { p_class: RVP.classes.grade10 });
  expect(otherClass.error).toBeNull();
  expect(otherClass.data).toBe(false);

  const otherStudent = await teacher.rpc("can_view_student", { p_student: RVP.students[0].id });
  expect(otherStudent.error).toBeNull();
  expect(otherStudent.data).toBe(false);

  const riverside = await signIn(RVP.emails.teacher2);
  const riversideScope = await riverside.rpc("user_scope");
  expect(riversideScope.error).toBeNull();
  expect((riversideScope.data?.class_ids ?? []) as string[]).toContain(RVP.classes.grade10);
  expect((riversideScope.data?.class_ids ?? []) as string[]).not.toContain(SEED.classes[0]);

  const tables = [
    "grades",
    "academic_years",
    "subjects",
    "grade_subjects",
    "student_enrolments",
    "teaching_assignments",
    "grade_head_assignments",
    "hod_assignments",
  ] as const;
  for (const table of tables) {
    const read = await teacher.from(table).select("*");
    expect(read.error, table).toBeTruthy();
  }
});
