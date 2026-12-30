# EduFlow launch checklist

Everything in the code is ready; these steps create the live environment. Do them in order.
Items marked **(you)** need your accounts; the rest can be done together in a session.

## 1. Supabase (production database and login) — (you)

1. Create a project at [supabase.com](https://supabase.com) → **New project**.
   - Region: **closest to the school** (e.g. `af-south-1` Cape Town if offered, otherwise `eu-west`).
   - Use a strong database password and store it in a password manager.
   - Plan: a real school needs the **Pro** plan (daily backups, no pausing). Those backups leave out uploaded files
     (photos, attachments, learning plans).
2. Link and push the schema (from this repo):
   ```bash
   supabase login
   supabase link --project-ref <your-project-ref>
   supabase db push
   ```
   Always run `supabase db push` **before** deploying a new app version, so new tables exist when the code arrives.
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
   (Invite user, Reset password, Confirm signup). They link to `/auth/confirm`, a page with a **Continue**
   button: links work on any device, and mail scanners (e.g. Outlook Safe Links) that pre-open links can't
   use them up. Subjects: "You're invited to EduFlow", "Reset your EduFlow password", "Confirm your EduFlow account".
6. **Authentication → Providers → Email**: keep **Confirm email** on. Minimum password length: 10.
   Set **Email OTP expiration** to `86400` seconds (24 hours) so invites opened the next day still work.
7. **Authentication → SMTP**: connect a real email provider (Resend, Postmark, Amazon SES…) using a sender on
   the school's domain (e.g. `no-reply@stjude.co.za`), with SPF/DKIM set up at the domain. Supabase's built-in
   email is rate-limited to a handful of messages per hour and is not for production.
8. **Database → Backups**: confirm a backup from the last day is listed. Point-in-time recovery is a paid extra.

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

3. Product site (optional but recommended):

   | Name | Value |
   |---|---|
   | `RESEND_API_KEY` | Resend API key (verify the sending domain in Resend first) |
   | `DEMO_NOTIFY_EMAIL` | the address that should receive demo requests |
   | `EMAIL_FROM` | e.g. `EduFlow <no-reply@your-domain>` |
   | `NEXT_PUBLIC_CONTACT_EMAIL` | public contact address (footer, privacy page, rate-limit message) — **required for production** |

   Parent email alerts (recommended — without them parents are not told about new updates):

   | Name | Value |
   |---|---|
   | `SMTP_URL` | your email provider's SMTP URL, e.g. `smtps://<user>:<password>@smtp.<provider>:465` — **server only** |
   | `MAIL_FROM` | e.g. `EduFlow <no-reply@your-domain>` (a sender verified with the provider) |

   Check the provider's daily and monthly limits: one school fee or announcement emails every parent, so a school with
   1,000 parents needs well over 1,000 a day. The app sends five a second. Emails over the provider's limit don't arrive.

4. **Settings → Functions → Region**: choose the region nearest your Supabase project
   (e.g. Cape Town `cpt1` for `af-south-1`). The default US region adds ~250 ms to every page.
   Phone notifications (optional). Make one pair with `npx web-push generate-vapid-keys` and keep it: a new pair
   switches off every phone that was on. Redeploy after adding them:

   | Name | Value |
   |---|---|
   | `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | the public key |
   | `VAPID_PRIVATE_KEY` | the private key — **server only** |

   CRM (optional). Lets your CRM suspend and restore schools, see [crm-api.md](crm-api.md). Redeploy after adding it:

   | Name | Value |
   |---|---|
   | `CRM_API_KEY` | 64 random characters (`openssl rand -hex 32`), and the same in the CRM — **server only** |

5. Add the school's domain under **Domains** and make sure it matches the Site URL above.

## 3. First accounts

1. Create the platform super-admin (from this repo, pointed at production — put the production URL and
   service-role key in a temporary `.env.local`, then delete it afterwards):
   ```bash
   npm run create-super-admin -- --email <you@school> --name "<Your Name>"
   ```
   The temporary `.env.local` needs `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` and
   `NEXT_PUBLIC_SITE_URL` (the live `https://` address).
   Accept the emailed invite and set a password.
2. Sign in → **Schools** → create Saint Jude's Academy (link-code prefix `SJA`) → invite the school administrator.
3. The administrator adds classes, invites teachers, adds students, and generates link codes to send home.

## 4. Before inviting real families

- [ ] Run through the flow once on production with a test student and a staff member's own email, then withdraw that student.
- [ ] Confirm invite, confirmation and password-reset emails arrive (check spam) and their links open the live site.
- [ ] Approve a test update for a learner linked to your own parent account and confirm the "New update about …" email arrives, its link opens the live site, and the incident shows "Parents emailed: 1".
- [ ] Send one invite to a school staff mailbox protected by Outlook/Microsoft 365 and confirm the link still works.
- [ ] **POPIA**: the app stores children's personal information. Agree with the school who the responsible party
      and information officer are, how long records are kept, how parents request access or correction, and
      publish a privacy notice. Supabase and Vercel act as operators; sign their data processing agreements.
- [ ] Decide who at the school holds the administrator accounts, and use strong unique passwords.
- [ ] Administrators must sign in with an authenticator app. In Supabase, confirm **Authentication > Multi-Factor** allows
      TOTP. Give each school at least two administrators, so one can reset the other's two-factor sign-in (Staff page) after
      a lost phone. The super admin's own can only be removed in the Supabase dashboard (the user's page).
- [ ] Keep `SUPABASE_SERVICE_ROLE_KEY` and both peppers out of email, chat and documents.
- [ ] Ask the legal adviser which learner information needs a parent's consent. Today a parent accepts the privacy policy, but nothing is hidden when they have not. After the policy changes, update `PRIVACY_VERSION` in `src/features/privacy/policy.ts` so every parent is asked again.
- [ ] Have a legal adviser review `/privacy` and `/terms`, then remove the "Draft" notice from `src/components/marketing/LegalPage.tsx`.
- [ ] Submit a test demo request on the live site and confirm the email arrives and it appears under **Demo requests**.

### A day on the live site

One person can do this in about an hour with three email addresses of their own and a phone. Use a made-up learner.

The order matters: a parent only gets emails about things that happen after they are linked.

**Office**
- [ ] Sign in and set up two-factor sign-in.
- [ ] In Settings, switch on parent email alerts, absence emails (off to start with), and photos and messages. Switch
      off afterwards what the school doesn't want.
- [ ] Add a class and a learner, invite a teacher, and put the teacher in the class.
- [ ] Create a link code for the learner.

**Parent, on a phone**
- [ ] Sign up, confirm the email address and enter the link code.
- [ ] Report an absence for tomorrow.

**Teacher**
- [ ] Accept the invite from the email and sign in.
- [ ] Take today's register and mark the learner absent.
- [ ] Report an incident and send it for review.
- [ ] Add homework, then a mark sheet, and paste a mark into it from a spreadsheet.
- [ ] Send a permission slip to the class. After the parent answers it, check that the answer shows.
- [ ] Give a detention and record whether the learner came.
- [ ] Add a learning plan, share it and download it.
- [ ] Send the parent a message. The parent answers it.

**Office again**
- [ ] Send the incident back once with a note. The teacher corrects it, then approve it with a summary for the parent.
- [ ] Post an announcement with **Also email parents** ticked. Add a calendar event, a school fee and a fundraiser.
      The teacher records what the learner brought.
- [ ] Open the learner's record and print it. Check that the earlier wording of the incident is there.
- [ ] On **School fees → Fee structure**, set next year's due dates and one fee, and check the learner count and total. Remove the fee again without charging it.
- [ ] Charge a fee that was due yesterday, then use **Remind parents** on the School fees page. A second try is refused.

**Parent again**
- [ ] The absence, incident and announcement emails arrived, not in spam, and their links open the live site.
- [ ] The parent answers the permission slip on their home page.
- [ ] The fee that was due yesterday shows as overdue, and the reminder email arrived without saying how much.
- [ ] The parent sees the incident summary, homework, fee, event, fundraiser and announcement.
- [ ] The parent does **not** see the teacher's own wording, the detention, or what the learner brought to the fundraiser.

**Afterwards**: remove the fee, fundraiser, event, homework, permission slip, announcement and learning plan, withdraw the learner, and
deactivate the test teacher.
Then run one friendly school for two weeks before adding more.

## 5. After launch

- The **Uptime** workflow checks twice an hour that the app and Supabase's sign-in service answer. It doesn't run a
  database query, so it can miss a problem with the database alone. When the school's own domain is added, change the
  address in `.github/workflows/uptime.yml` to it.
- GitHub emails a failure to the account that last edited the schedule. On that account, check that email is on under
  **Settings → Notifications → Actions**. GitHub switches scheduled workflows off after 60 days without a change to the
  repository; switch it on again under **Actions**.
- Watch Vercel and Supabase logs for errors during the first week.
- Link-code attempts older than 90 days are purged automatically each month by the `purge-link-code-attempts` pg_cron job.
- Sign-in, code and password-reset attempts older than a day are purged daily by the `purge-auth-attempts` pg_cron job.
- Demo requests are purged automatically each month by the `purge-demo-requests` pg_cron job (closed > 12 months,
  open > 24 months). After `supabase db push`, confirm it exists: `select jobname from cron.job;`.
- Changes to the database go through new files in `supabase/migrations/` and `supabase db push` — never edit
  production tables by hand.
