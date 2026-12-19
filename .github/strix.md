# EduFlow penetration test

EduFlow is a multi-school app (Next.js and Supabase). This is a throwaway copy with invented data.

## Targets
- Web app: http://host.docker.internal:3100
- Supabase API: http://host.docker.internal:54321. The public anon key is NEXT_PUBLIC_SUPABASE_ANON_KEY
  in `.env.local`. Real attackers have that key, so attack this API directly too.
- `.env.local` also holds the service role key. Real attackers do not have it: never use it, and do not
  report that it is in that file.

## Test accounts (password for all: Password123!)
superadmin@stjude.test, admin@stjude.test, teacher@stjude.test (Grade 5A),
teacher2@stjude.test (Grade 5B), parent@stjude.test, parent2@stjude.test

If the admin or super admin is asked for a 6-digit code, generate it (TOTP, 30 seconds, SHA-1) from the key
JBSWY3DPEHPK3PXP. Also try to get past that step with only the password, through the app and the API.

## Focus, most important first
1. A parent reading another family's child: updates, attendance, announcements, attachments
2. A teacher reading or changing a class they do not teach
3. One school reaching another. Create a second school as the super admin first.
4. A parent or teacher gaining admin or super-admin rights, including through direct API calls
5. Sign-up without a valid link code, code guessing, password reset and session handling
6. Stored scripts in names, notes, announcements and CSV imports; unsafe uploads; CSV formula injection

## Out of scope
- Any host other than the two targets
- Denial of service and load testing
