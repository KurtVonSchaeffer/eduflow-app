import { execSync } from "node:child_process";
import type { Page } from "@playwright/test";

export const MAILPIT = "http://localhost:54324/api/v1";

export function resetDb() {
  execSync("supabase db reset", { stdio: "ignore", timeout: 240_000 });
}

export async function login(page: Page, email: string, password = "Password123!") {
  // Stay on the current login page (it may carry ?next=); otherwise open it.
  if (!new URL(page.url(), "http://x").pathname.startsWith("/auth/login")) await page.goto("/auth/login");
  await page.waitForLoadState("networkidle"); // let React hydrate before submitting
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(password);
  await page.getByRole("button", { name: /sign in/i }).click();
}

/** Run SQL as postgres against the local Supabase DB (test setup only). */
export function sql(query: string): string {
  return execSync(`docker exec -i supabase_db_EduFlow psql -U postgres -tA -v ON_ERROR_STOP=1`, {
    input: query,
    encoding: "utf8",
  }).trim();
}

/** First auth link (our /auth/callback token-hash link) from the newest message to `to`. */
export async function latestEmailLink(to: string): Promise<string> {
  for (let i = 0; i < 20; i++) {
    const list = await fetch(`${MAILPIT}/messages`).then((r) => r.json());
    const msg = (list.messages ?? []).find((m: { To: { Address: string }[] }) =>
      m.To.some((t) => t.Address.toLowerCase() === to.toLowerCase()),
    );
    if (msg) {
      const full = await fetch(`${MAILPIT}/message/${msg.ID}`).then((r) => r.json());
      const body: string = `${full.HTML ?? ""}\n${full.Text ?? ""}`;
      const m = body.match(/https?:\/\/[^\s"'<>]+\/auth\/callback\?[^\s"'<>]*/);
      if (m) return m[0].replace(/&amp;/g, "&");
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`No email link for ${to}`);
}
