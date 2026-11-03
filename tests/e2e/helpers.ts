import { execSync } from "node:child_process";
import type { Page } from "@playwright/test";
import { SEED } from "./seed-ids";

export const MAILPIT = "http://localhost:54324/api/v1";

/** Resets the local database to migrations + seed. Retries once: the CLI occasionally fails while
 * restarting containers; a second failure throws with the CLI's own output. */
export function resetDb() {
  for (let attempt = 1; ; attempt++) {
    try {
      execSync("supabase db reset", { stdio: "pipe", timeout: 240_000 });
      return;
    } catch (error) {
      if (attempt >= 2) {
        const e = error as { stdout?: Buffer; stderr?: Buffer };
        throw new Error(`supabase db reset failed twice:\n${e.stderr?.toString() ?? ""}${e.stdout?.toString() ?? ""}`.slice(0, 4000));
      }
    }
  }
}

const watched = new WeakSet<Page>();
/** DEBUG (E2E_DEBUG): log browser errors and server-action POSTs for this page. */
function watch(page: Page) {
  if (!process.env.E2E_DEBUG || watched.has(page)) return;
  watched.add(page);
  page.on("console", (m) => console.log(`[console.${m.type()}] ${m.text().slice(0, 300)}`));
  page.on("requestfailed", (r) => console.log(`[requestfailed] ${r.method()} ${r.url()} ${r.failure()?.errorText}`));
  page.on("request", (r) => { if (r.method() === "GET" && (r.headers()["rsc"] || r.url().includes("_rsc"))) console.log(`[RSC GET] ${new URL(r.url()).pathname}`); });
  page.on("response", (r) => { if (r.request().method() === "GET" && r.status() >= 400) console.log(`[GET ${r.status()}] ${r.url()}`); });
  page.on("request", (r) => { if (r.url().includes("/_next/static/chunks/")) console.log(`[chunk] ${new URL(r.url()).pathname.split("/").pop()}`); });
  page.on("pageerror", (e) => console.log(`[pageerror] ${e.message}`));
  page.on("response", async (r) => {
    const req = r.request();
    if (req.method() !== "POST") return;
    const action = req.headers()["next-action"];
    let body = "";
    try { body = (await r.text()).slice(0, 300).replace(/\s+/g, " "); } catch {}
    let full = "";
    try { full = await r.text(); } catch {}
    const has = ["\"ok\":true", "\"ok\":false", "Draft", "Changes requested", "Awaiting review", "Saved."].filter((k) => full.includes(k)).join("|");
    console.log(`[POST ${r.status()}] ${new URL(r.url()).pathname} action=${action ?? "-"} len=${full.length} has=${has} start=${body.slice(0, 80)}`);
    const okLine = full.split("\n").find((l) => l.includes("\"ok\""));
    if (okLine) console.log(`   result: ${okLine.slice(0, 200)}`);
  });
}

/** DEBUG: dump URL and main text of a failed test's page. */
export async function dumpOnFailure(page: Page, failed: boolean) {
  if (!process.env.E2E_DEBUG || !failed) return;
  const text = await page.locator("main").innerText().catch(() => "(no main)");
  const buttons = await page.locator("main button").evaluateAll((els) =>
    els.map((e) => `${e.textContent?.trim()}[disabled=${(e as HTMLButtonElement).disabled} busy=${e.getAttribute("aria-busy")}]`).join(", "),
  ).catch(() => "?");
  console.log(`[FAILED BUTTONS] ${buttons}`);
  console.log(`[FAILED PAGE] ${page.url()}\n${text.slice(0, 1500)}`);
}

export async function login(page: Page, email: string, password = "Password123!") {
  watch(page);
  // Stay on the current login page (it may carry ?next=); otherwise open it.
  if (!new URL(page.url(), "http://x").pathname.startsWith("/auth/login")) await page.goto("/auth/login");
  await page.waitForLoadState("networkidle"); // let React hydrate before submitting
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(password);
  await page.getByRole("button", { name: /sign in/i }).click();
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
select set_config('request.jwt.claims', '{"sub":"${SEED.users.admin}","role":"authenticated"}', true);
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
