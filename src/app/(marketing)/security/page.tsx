import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Security & POPIA · EduFlow",
  description: "How EduFlow keeps learner and parent information separate, limited by role, and auditable.",
  openGraph: { title: "Security & POPIA · EduFlow", description: "How EduFlow protects learner and parent information." },
};

const SECTIONS: Array<[string, string]> = [
  [
    "Each school's data is separate",
    "Every table in EduFlow's database is protected by row-level security. Staff and parents can only ever reach records that belong to their own school — this is enforced by the database itself, not only by the app's screens.",
  ],
  [
    "Access by role",
    "Teachers see only the classes they're assigned to and those learners. Parents see only the children linked to their account. Staff accounts are by invitation only, and an administrator can deactivate an account — access stops immediately.",
  ],
  [
    "Staff notes stay internal",
    "What a teacher writes about an incident is visible to staff only. Families receive the summary an administrator writes and approves, nothing more.",
  ],
  [
    "Platform administrators",
    "EduFlow's platform administrators can view school records only to set up and support your school — for example when creating a school or helping an administrator. They cannot see passwords, and every school's own administrators remain in charge of their records.",
  ],
  [
    "Parent linking",
    "Parents connect to their child with a link code issued by the school. Codes are stored only as one-way hashes, attempts are rate-limited, and the school can revoke or replace a code at any time. Withdrawing a learner automatically cancels their code.",
  ],
  [
    "Accounts",
    "Parents confirm their email address before they can sign in. Passwords can be reset by email. Email links open a confirmation step, so security scanners can't use them up.",
  ],
  [
    "Audit log",
    "Key actions — approving or withdrawing an incident, issuing or revoking link codes, linking or unlinking parents, and changing account or learner status — are recorded with who did them and when. The log can't be edited.",
  ],
  [
    "Hosting",
    "The application runs on Vercel, and the database and sign-in service run on Supabase. The hosting region is chosen when a deployment is set up.",
  ],
];

export default function SecurityPage() {
  return (
    <div className="max-w-3xl mx-auto px-6 py-16 space-y-12">
      <header className="space-y-4">
        <h1 className="font-headline text-4xl font-extrabold tracking-tight text-on-surface">Security &amp; POPIA</h1>
        <p className="text-lg text-on-surface-variant leading-relaxed">
          Schools trust EduFlow with information about children and their families. This page explains, in plain language, how
          that information is protected.
        </p>
      </header>
      {SECTIONS.map(([title, body]) => (
        <section key={title} className="space-y-2">
          <h2 className="font-headline text-xl font-bold text-on-surface">{title}</h2>
          <p className="text-on-surface-variant leading-relaxed">{body}</p>
        </section>
      ))}
      <section className="space-y-3 rounded-xl border border-outline-variant/20 bg-surface-container-low p-6">
        <h2 className="font-headline text-xl font-bold text-on-surface">POPIA</h2>
        <p className="text-on-surface-variant leading-relaxed">
          Under the Protection of Personal Information Act, your school is the responsible party for the learner and parent
          information it keeps in EduFlow. EduFlow acts as an operator: it processes that information only on the school&apos;s
          instructions and to provide the service.
        </p>
        <p className="text-on-surface-variant leading-relaxed">
          Administrators can correct learner and account records directly. Parents who want to see or correct their information
          should contact their school; the school can ask us for help with any request.
        </p>
        <p className="text-sm text-on-surface-variant">
          See also our <Link href="/privacy" className="font-semibold text-primary hover:underline">privacy policy</Link>.
        </p>
      </section>
    </div>
  );
}
