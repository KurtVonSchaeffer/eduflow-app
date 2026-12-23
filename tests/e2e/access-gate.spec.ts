import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { test, expect } from "@playwright/test";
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
  if (email === SEED.emails.admin || email === SEED.emails.superAdmin) {
    const { data: factors } = await client.auth.mfa.listFactors();
    const factor = factors?.totp[0];
    if (!factor) throw new Error("admin has no TOTP factor");
    const { error: mfaError } = await client.auth.mfa.challengeAndVerify({ factorId: factor.id, code: totp(SEED_TOTP_SECRET) });
    if (mfaError) throw mfaError;
  }
  return client;
}

test("anon key cannot read learner rows and sign-up creates no profile", async () => {
  const { url, anon } = env();
  const anonClient = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
  const students = await anonClient.from("students").select("id");
  expect(students.data ?? []).toEqual([]);

  const email = `anon-signup-${Date.now()}@example.test`;
  const { data, error } = await anonClient.auth.signUp({ email, password: "Password123!" });
  expect(error).toBeNull();
  if (data.user) {
    const profiles = await anonClient.from("profiles").select("id").eq("id", data.user.id);
    expect(profiles.data ?? []).toEqual([]);
    const after = await anonClient.from("students").select("id");
    expect(after.data ?? []).toEqual([]);
  }
});

test("signed-in roles see only the learners the access model allows", async () => {
  const teacher = await signIn(SEED.emails.teacher);
  const teacherRows = await teacher.from("students").select("id, class_id");
  expect((teacherRows.data ?? []).every((s) => s.class_id === SEED.classes[0])).toBe(true);
  expect((teacherRows.data ?? []).some((s) => s.id === SEED.students[7].id)).toBe(false);

  const parent = await signIn(SEED.emails.parent);
  const parentRows = await parent.from("students").select("id");
  expect((parentRows.data ?? []).map((s) => s.id)).toEqual([SEED.guardianships.parent]);

  const otherParent = await signIn(SEED.emails.parent2);
  const other = await otherParent.from("students").select("id").eq("id", SEED.students[0].id);
  expect(other.data ?? []).toEqual([]);

  const admin = await signIn(SEED.emails.admin);
  const adminRows = await admin.from("students").select("id");
  expect((adminRows.data ?? []).length).toBeGreaterThanOrEqual(20);

  const escalate = await teacher.from("profiles").update({ role: "admin" }).eq("id", SEED.users.teacher);
  expect(escalate.error).toBeTruthy();
});

test("service role key is not exposed to the browser bundle", async ({ page }) => {
  await page.goto("/auth/login");
  const html = await page.content();
  expect(html).not.toContain("SERVICE_ROLE");
  expect(html).not.toMatch(/service_role/);
  const scripts = await page.locator("script[src]").evaluateAll((nodes) => nodes.map((n) => (n as HTMLScriptElement).src));
  for (const src of scripts.filter((s) => s.includes("/_next/"))) {
    const body = await (await page.request.get(src)).text();
    expect(body, src).not.toContain(process.env.SUPABASE_SERVICE_ROLE_KEY ?? "service-role-missing");
  }
});
