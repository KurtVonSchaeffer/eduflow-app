import { Building2, FileClock, KeyRound, Link2, LockKeyhole, Mail, MessageCircle, Scale, Server, ShieldCheck, UserCog, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Illustration } from "@/components/ui/illustration";

export const metadata: Metadata = {
  title: "Security & POPIA · EduFlow",
  description: "How EduFlow keeps learner and parent information separate, limited by role, and auditable.",
  openGraph: { title: "Security & POPIA · EduFlow", description: "How EduFlow protects learner and parent information." },
};

const SECTIONS: Array<[string, string, LucideIcon]> = [
  [
    "Each school's data is separate",
    "Every table in EduFlow's database is protected by row-level security. Staff and parents can only ever reach records that belong to their own school. This is enforced by the database itself, not only by the app's screens.",
    Building2,
  ],
  [
    "Access by role",
    "Teachers see only the classes they're assigned to and those learners; a teacher made grade head can also view their grade, read-only. Parents see only the children linked to their account. Staff accounts are by invitation only, and an administrator can deactivate an account, and access stops immediately.",
    UserCog,
  ],
  [
    "Staff notes stay internal",
    "What a teacher writes about an incident is visible to staff only. Families receive only the summary an administrator writes and approves.",
    LockKeyhole,
  ],
  [
    "Photos and messages are the school's choice",
    "Schools can let class teachers and parents send each other messages, and teachers send photos, without a review. This is off until an administrator switches it on. A photo is visible only to that learner's parents and the school's staff who work with them, each parent's messages are kept apart from other parents', and administrators can see everything sent.",
    MessageCircle,
  ],
  [
    "Email alerts carry no details",
    "When an update is approved, parents get an email saying there's news about their child, with a link to sign in. The update itself never goes in the email. Announcement emails carry only the title. The school can switch parent emails off, and so can each parent.",
    Mail,
  ],
  [
    "Platform administrators",
    "EduFlow's platform administrators can view school records only to set up and support your school, for example when creating a school or helping an administrator. They cannot see passwords, and every school's own administrators remain in charge of their records.",
    ShieldCheck,
  ],
  [
    "Parent linking",
    "Parents connect to their child with a link code issued by the school. Codes are stored only as one-way hashes, attempts are rate-limited, and the school can revoke or replace a code at any time. Withdrawing a learner automatically cancels their code.",
    Link2,
  ],
  [
    "Accounts",
    "Parents confirm their email address before they can sign in. Passwords can be reset by email. Email links open a confirmation step, so security scanners can't use them up.",
    KeyRound,
  ],
  [
    "Audit log",
    "Key actions (approving or withdrawing an incident, importing learners, posting or changing announcements, issuing or revoking link codes, linking or unlinking parents, and changing account or learner status) are recorded with who did them and when. The log can't be edited.",
    FileClock,
  ],
  [
    "Hosting",
    "The application runs on Vercel, and the database and sign-in service run on Supabase. The hosting region is chosen when a deployment is set up.",
    Server,
  ],
];

export default function SecurityPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6 sm:py-16">
      <header className="relative overflow-hidden rounded-hero bg-gradient-to-br from-mint-from to-mint-to p-6 sm:p-10">
        <Illustration name="shield" size={140} eager className="pointer-events-none absolute hidden sm:block -right-4 -bottom-6 opacity-90 sm:right-8 sm:bottom-4" />
        <div className="relative max-w-2xl space-y-4 sm:pr-32">
          <h1 className="font-headline text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">Security &amp; POPIA</h1>
          <p className="text-lg leading-relaxed text-ink/80">
            Schools trust EduFlow with information about children and their families. This page explains, in plain language, how
            that information is protected.
          </p>
        </div>
      </header>
      <div className="grid gap-4 md:grid-cols-2">
        {SECTIONS.map(([title, body, Icon]) => (
          <section key={title} className="space-y-3 rounded-card bg-surface p-5 shadow-card sm:p-6">
            <span className="inline-flex size-11 items-center justify-center rounded-full bg-mint-from text-mint-ink">
              <Icon aria-hidden className="size-5" />
            </span>
            <h2 className="font-headline text-xl font-bold text-ink">{title}</h2>
            <p className="leading-relaxed text-ink-muted">{body}</p>
          </section>
        ))}
      </div>
      <section className="space-y-3 rounded-hero bg-ink p-6 text-white sm:p-10">
        <span className="inline-flex size-11 items-center justify-center rounded-full bg-white/10">
          <Scale aria-hidden className="size-5" />
        </span>
        <h2 className="font-headline text-2xl font-bold">POPIA</h2>
        <p className="max-w-3xl leading-relaxed text-white/80">
          Under the Protection of Personal Information Act, your school is the responsible party for the learner and parent
          information it keeps in EduFlow. EduFlow acts as an operator: it processes that information only on the school&apos;s
          instructions and to provide the service.
        </p>
        <p className="max-w-3xl leading-relaxed text-white/80">
          Administrators can correct learner and account records directly. Parents who want to see or correct their information
          should contact their school; the school can ask us for help with any request.
        </p>
        <p className="text-sm text-white/80">
          See also our <Link href="/privacy" className="font-semibold text-white underline underline-offset-2">privacy policy</Link>.
        </p>
      </section>
    </div>
  );
}
