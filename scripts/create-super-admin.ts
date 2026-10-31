/**
 * Bootstrap a super-admin: invites the user by email and creates their profile.
 * Usage: npm run create-super-admin -- --email <e> --name <n>
 * Reads NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY from the environment
 * (the npm script loads .env.local).
 */
import { parseArgs } from "node:util";
import { createClient } from "@supabase/supabase-js";

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

async function main() {
  const { values } = parseArgs({
    options: { email: { type: "string" }, name: { type: "string" } },
  });
  const email = values.email?.trim().toLowerCase();
  const name = values.name?.trim();
  if (!email || !name) fail("Usage: create-super-admin --email <email> --name <full name>");

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  if (!url || !key || !site) fail("NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and NEXT_PUBLIC_SITE_URL must be set.");

  const supabase = createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: existing, error: lookupError } = await supabase
    .from("profiles")
    .select("id")
    .eq("email", email)
    .maybeSingle();
  if (lookupError) fail(`Profile lookup failed: ${lookupError.message}`);
  if (existing) fail(`A profile with email ${email} already exists.`);

  const { data, error: inviteError } = await supabase.auth.admin.inviteUserByEmail(email, {
    redirectTo: `${site}/auth/callback?next=/auth/set-password`,
    data: { full_name: name },
  });
  if (inviteError || !data.user) fail(`Invite failed: ${inviteError?.message ?? "no user returned"}`);

  const { error: insertError } = await supabase.from("profiles").insert({
    id: data.user.id,
    role: "super_admin",
    school_id: null,
    full_name: name,
    email,
    status: "invited",
  });
  if (insertError) {
    // Roll back the auth user so the command can be retried cleanly.
    const { error: deleteError } = await supabase.auth.admin.deleteUser(data.user.id);
    if (deleteError) console.error(`Also could not remove auth user ${data.user.id}: ${deleteError.message}`);
    fail(`Profile insert failed: ${insertError.message}`);
  }

  console.log(`Invited super-admin ${email}.`);
}

main().catch((e) => fail(e instanceof Error ? e.message : String(e)));
