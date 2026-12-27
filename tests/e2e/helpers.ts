import { execFileSync, execSync } from "node:child_process";
import type { Page } from "@playwright/test";
import { SEED, SEED_TOTP_SECRET } from "./seed-ids";
import { totp } from "./totp";

export const MAILPIT = "http://localhost:54324/api/v1";

/** Resets the local database to migrations + seed. Retries once: the CLI occasionally fails while
 * restarting containers; a second failure throws with the CLI's own output. */
export function resetDb() {
  for (let attempt = 1; ; attempt++) {
    try {
      execSync("supabase db reset", { stdio: "pipe", timeout: 240_000 });
      waitForApi();
      return;
    } catch (error) {
      if (attempt >= 2) {
        const e = error as { stdout?: Buffer; stderr?: Buffer };
        throw new Error(`supabase db reset failed twice:\n${e.stderr?.toString() ?? ""}${e.stdout?.toString() ?? ""}`.slice(0, 4000));
      }
    }
  }
}

/** The API restarts and re-reads the tables after a reset, and refuses sign-ins until then: waits until it
 * can read a table made after the reset. */
function waitForApi() {
  process.loadEnvFile(".env.local");
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
  for (let i = 0; i < 60; i++) {
    try {
      sql("create table if not exists public.reset_done (); grant select on public.reset_done to anon; notify pgrst, 'reload schema';");
      const status = execFileSync(
        "curl",
        ["-s", "-o", "/dev/null", "-w", "%{http_code}", "-H", `apikey: ${key}`, "http://localhost:54321/rest/v1/reset_done"],
        { encoding: "utf8" },
      );
      if (status === "200") {
        sql("drop table public.reset_done;");
        return;
      }
    } catch {
      // The database or the API is still restarting.
    }
    execSync("sleep 1");
  }
  throw new Error("The API did not come back after the database reset.");
}

export async function login(page: Page, email: string, password = "Password123!") {
  // Stay on the current login page (it may carry ?next=); otherwise open it.
  if (!new URL(page.url(), "http://x").pathname.startsWith("/auth/login")) await page.goto("/auth/login");
  await page.waitForLoadState("networkidle"); // let React hydrate before submitting
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(password);
  await page.getByRole("button", { name: /sign in/i }).click();
  if (email === SEED.emails.admin || email === SEED.emails.superAdmin) await enterTwoFactorCode(page);
}

/** Second step for administrators. */
export async function enterTwoFactorCode(page: Page, secret: string = SEED_TOTP_SECRET) {
  await page.waitForURL(/\/auth\/two-factor/);
  await page.waitForLoadState("networkidle");
  await page.locator('input[name="code"]').fill(totp(secret));
  await page.getByRole("button", { name: "Continue" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/auth/"));
}

/** Run SQL as postgres against the local Supabase DB (test setup only). */
export function sql(query: string): string {
  return execSync(`docker exec -i supabase_db_EduFlow psql -U postgres -qtA -v ON_ERROR_STOP=1`, {
    input: query,
    encoding: "utf8",
  }).trim();
}

/** First auth link (our /auth/confirm token-hash link) from the newest message to `to`. */
export async function latestEmailLink(to: string): Promise<string> {
  for (let i = 0; i < 20; i++) {
    const list = await fetch(`${MAILPIT}/messages`).then((r) => r.json());
    const msg = (list.messages ?? []).find((m: { To: { Address: string }[] }) =>
      m.To.some((t) => t.Address.toLowerCase() === to.toLowerCase()),
    );
    if (msg) {
      const full = await fetch(`${MAILPIT}/message/${msg.ID}`).then((r) => r.json());
      const body: string = `${full.HTML ?? ""}\n${full.Text ?? ""}`;
      const m = body.match(/https?:\/\/[^\s"'<>]+\/auth\/confirm\?[^\s"'<>]*/);
      if (m) return m[0].replace(/&amp;/g, "&");
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`No email link for ${to}`);
}

/** Generate a link code for a seed student, as the seed admin (generate_link_code requires an admin session). */
export function generateCodeFor(admissionNumber: string): string {
  const out = sql(`begin;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"${SEED.users.admin}","role":"authenticated","aal":"aal2"}', true);
select public.generate_link_code(id) from public.students where admission_number = '${admissionNumber}';
commit;`);
  return out.split("\n").pop()!.trim();
}

export function countRows(table: string): number {
  return Number(sql(`select count(*) from ${table};`));
}

export function studentFirstName(admissionNumber: string): string {
  return sql(`select first_name from public.students where admission_number = '${admissionNumber}';`);
}

/** Open the newest auth email's link and press Continue (links never verify on a plain GET, so mail scanners can't use them up). */
export async function followEmailLink(page: Page, to: string) {
  await page.goto(await latestEmailLink(to));
  await page.getByRole("button", { name: /continue/i }).click();
  // The confirm URL itself contains next=/…, so wait until we've actually left /auth/confirm.
  await page.waitForURL((url) => !url.pathname.startsWith("/auth/confirm"));
}
