# EduFlow launch checklist

Everything in the code is ready; these steps create the live environment. Do them in order.
Items marked **(you)** need your accounts; the rest can be done together in a session.

## 1. Supabase (production database and login) — (you)

1. Create a project at [supabase.com](https://supabase.com) → **New project**.
   - Region: **closest to the school** (e.g. `af-south-1` Cape Town if offered, otherwise `eu-west`).
   - Use a strong database password and store it in a password manager.
   - Plan: the **Pro** plan is recommended for a real school (daily backups, point-in-time recovery, no project pausing).
2. Link and push the schema (from this repo):
   ```bash
   supabase login
   supabase link --project-ref <your-project-ref>
   supabase db push
   ```
   **Never run `supabase/seed.sql` against production** — it creates test users with a public password.
3. Create the link-code secret (SQL editor in the Supabase dashboard). Generate 64 random characters first
   (`openssl rand -hex 32`) and keep them only here:
   ```sql
   select vault.create_secret('<64 random characters>', 'link_code_pepper');
   ```
4. **Authentication → URL configuration**
   - Site URL: `https://<your-domain>`
   - Redirect URLs: `https://<your-domain>/auth/callback**`
5. **Authentication → Email templates** — paste the three templates from `supabase/templates/`
   (Invite user, Reset password, Confirm signup). They link straight to `/auth/callback` with a token hash,
   which is what makes invite and confirmation links work on any device. Subjects:
   "You're invited to EduFlow", "Reset your EduFlow password", "Confirm your EduFlow account".
6. **Authentication → Providers → Email**: keep **Confirm email** on. Minimum password length: 10.
7. **Authentication → SMTP**: connect a real email provider (Resend, Postmark, Amazon SES…) using a sender on
   the school's domain (e.g. `no-reply@stjude.co.za`), with SPF/DKIM set up at the domain. Supabase's built-in
   email is rate-limited to a handful of messages per hour and is not for production.
8. **Database → Backups**: confirm daily backups; enable point-in-time recovery if on Pro.

## 2. Vercel (hosting) — (you)

1. Import the GitHub repo at [vercel.com/new](https://vercel.com/new) (framework: Next.js).
2. Environment variables (Production):

   | Name | Value |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | Project URL (Supabase → Settings → API) |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon / publishable key |
   | `SUPABASE_SERVICE_ROLE_KEY` | service_role / secret key — **server only, never share** |
   | `LINK_CODE_PEPPER` | a *different* 64 random characters (`openssl rand -hex 32`) |
   | `NEXT_PUBLIC_SITE_URL` | `https://<your-domain>` |

3. Add the school's domain under **Domains** and make sure it matches the Site URL above.

## 3. First accounts

1. Create the platform super-admin (from this repo, pointed at production — put the production URL and
   service-role key in a temporary `.env.local`, then delete it afterwards):
   ```bash
   npm run create-super-admin -- --email <you@school> --name "<Your Name>"
   ```
   Accept the emailed invite and set a password.
2. Sign in → **Schools** → create Saint Jude's Academy (link-code prefix `SJA`) → invite the school administrator.
3. The administrator adds classes, invites teachers, adds students, and generates link codes to send home.

## 4. Before inviting real families

- [ ] Run through the flow once on production with a test student and a staff member's own email, then withdraw that student.
- [ ] Confirm invite, confirmation and password-reset emails arrive (check spam) and their links open the live site.
- [ ] **POPIA**: the app stores children's personal information. Agree with the school who the responsible party
      and information officer are, how long records are kept, how parents request access or correction, and
      publish a privacy notice. Supabase and Vercel act as operators; sign their data processing agreements.
- [ ] Decide who at the school holds the administrator accounts, and use strong unique passwords.
- [ ] Keep `SUPABASE_SERVICE_ROLE_KEY` and both peppers out of email, chat and documents.

## 5. After launch

- Watch Vercel and Supabase logs for errors during the first week.
- `link_code_attempts` grows with every code attempt; add a monthly clean-up of rows older than 90 days.
- Changes to the database go through new files in `supabase/migrations/` and `supabase db push` — never edit
  production tables by hand.
