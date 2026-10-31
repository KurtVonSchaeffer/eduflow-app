import type { Metadata } from "next";
import { ArrowRight, ChevronDown, ClipboardCheck, Database, History, LockKeyhole, Scale, ShieldCheck, UserCheck, Users, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { FloatingObjects } from "@/components/marketing/motion";
import { RoleCard } from "@/components/marketing/RoleCard";
import { Screenshot } from "@/components/marketing/Screenshot";
import { Button } from "@/components/ui/button";
import { Illustration, type IllustrationName } from "@/components/ui/illustration";
import type { Tone } from "@/styles/tokens";

export const metadata: Metadata = {
  title: "EduFlow — school-to-home communication your staff can trust",
  description:
    "EduFlow connects your office, teachers and parents — with every update reviewed before it reaches a family. Built for South African schools.",
  openGraph: {
    title: "EduFlow — school-to-home communication your staff can trust",
    description: "Class lists, parent link codes and admin-reviewed updates in one place.",
  },
};

const ROLES: { title: string; body: string; shot: string; alt: string; tone: Tone }[] = [
  {
    title: "School office",
    body: "Keep class lists up to date, invite staff by email, and give every learner a one-time link code to send home to their parents.",
    shot: "/screenshots/admin-students.png",
    alt: "Student list in the EduFlow administrator portal",
    tone: "lavender",
  },
  {
    title: "Teachers",
    body: "Log incidents and positive observations for the classes you teach — and only those classes. Your notes stay with staff.",
    shot: "/screenshots/teacher-incident.png",
    alt: "A teacher logging an observation in EduFlow",
    tone: "mint",
  },
  {
    title: "Administrators",
    body: "Review every entry before it goes home. Write the wording parents will see, or send it back to the teacher with a note.",
    shot: "/screenshots/admin-review.png",
    alt: "An administrator reviewing an incident before sharing it with parents",
    tone: "rose",
  },
  {
    title: "Parents",
    body: "Sign up with your child's link code and see updates about your own children — never anyone else's.",
    shot: "/screenshots/parent-child.png",
    alt: "A parent viewing approved updates about their child",
    tone: "peach",
  },
];

const PROBLEMS: { title: string; body: string; illustration: IllustrationName }[] = [
  { title: "Notes go missing", body: "Paper slips and loose emails get lost between school and home.", illustration: "clipboard" },
  { title: "Group chats mix everyone together", body: "Class WhatsApp groups put every family's business in front of every other family.", illustration: "chat" },
  { title: "Teachers worry about what goes home", body: "A quick note written in a busy moment can reach a parent before anyone has checked it.", illustration: "bell" },
];

const PRIVACY: { text: string; icon: LucideIcon }[] = [
  { text: "Staff and parents only ever reach their own school's information, enforced in the database itself.", icon: ShieldCheck },
  { text: "Teachers see only their classes; parents see only their own children.", icon: Users },
  { text: "Parent link codes are single-purpose, revocable and never stored in readable form.", icon: LockKeyhole },
  { text: "Key actions are recorded in an audit log that can't be edited.", icon: UserCheck },
];

const PROOF: { text: string; icon: LucideIcon }[] = [
  { text: "Every update reviewed before it goes home", icon: ClipboardCheck },
  { text: "Row-level security on every table", icon: Database },
  { text: "POPIA: your school stays the responsible party", icon: Scale },
  { text: "An audit log that can't be edited", icon: History },
];

const FAQ: { q: string; a: string }[] = [
  {
    q: "Do parents need to install an app?",
    a: "No. EduFlow runs in the browser on any phone or computer. Parents sign up with the link code their school sends home and confirm their email address.",
  },
  {
    q: "Can teachers message parents directly?",
    a: "No. Teachers write notes for staff. An administrator reviews each entry and writes the summary the family sees — or sends it back to the teacher with a note.",
  },
  {
    q: "Who can see a learner's information?",
    a: "Staff at the learner's own school, limited by role: teachers see only the classes they're assigned to, and parents see only the children linked to their account.",
  },
  {
    q: "What happens if a link code ends up with the wrong person?",
    a: "The school can revoke or replace a code at any time, attempts are rate-limited, and withdrawing a learner automatically cancels their code.",
  },
  {
    q: "Where is our data hosted?",
    a: "The application runs on Vercel, and the database and sign-in service run on Supabase. The hosting region is chosen when your school's deployment is set up.",
  },
];

export default function HomePage() {
  return (
    <>
      {/* Hero */}
      <section className="relative mx-3 mt-6 overflow-hidden rounded-hero bg-gradient-to-br from-mint-from via-sky-from to-peach-from sm:mx-4">
        <div className="mx-auto grid max-w-6xl gap-12 px-6 pt-14 pb-16 sm:px-10 lg:grid-cols-[1.05fr_1fr] lg:items-center lg:py-24">
          <div className="relative z-10 flex flex-col gap-6">
            <h1 className="font-headline text-4xl leading-[1.05] font-extrabold tracking-tight text-ink sm:text-5xl lg:text-6xl">
              School-to-home communication your staff can trust.
            </h1>
            <p className="max-w-xl text-lg leading-relaxed text-ink/75">
              EduFlow connects your office, teachers and parents — with every update reviewed before it reaches a family.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/demo">Request a demo <ArrowRight aria-hidden className="size-4" /></Link>
              </Button>
              <Button asChild size="lg" variant="ghost" className="bg-surface/60 hover:bg-surface">
                <Link href="/auth/login">Sign in</Link>
              </Button>
            </div>
          </div>
          <div className="relative">
            <Screenshot src="/screenshots/parent-child.png" alt="A parent's view of their child's approved updates in EduFlow" priority className="lg:rotate-2" />
            <FloatingObjects
              items={[
                { name: "book", className: "absolute -top-10 -left-6 size-24 sm:size-28", size: 120 },
                { name: "bell", className: "absolute -right-4 -bottom-10 size-24 sm:size-28", size: 120 },
                { name: "pencil", className: "absolute top-1/3 -right-8 hidden size-20 lg:block", size: 96 },
              ]}
            />
          </div>
        </div>
      </section>

      {/* Proof strip */}
      <section aria-label="Why schools trust EduFlow" className="mx-auto max-w-6xl px-6 pt-10">
        <ul className="grid gap-x-8 gap-y-4 rounded-hero bg-surface px-6 py-5 sm:grid-cols-2 lg:grid-cols-4">
          {PROOF.map(({ text, icon: Icon }) => (
            <li key={text} className="flex items-start gap-3 text-sm font-semibold text-ink">
              <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-mint-ink" />
              {text}
            </li>
          ))}
        </ul>
      </section>

      {/* The problem */}
      <section className="mx-auto grid max-w-6xl gap-10 px-6 py-20 lg:grid-cols-[1fr_1.4fr] lg:gap-16">
        <h2 className="max-w-md font-headline text-3xl font-bold text-ink sm:text-4xl">Getting updates home shouldn&apos;t be this hard</h2>
        <ul className="flex flex-col gap-2">
          {PROBLEMS.map((p) => (
            <li key={p.title} className="flex items-center gap-5 rounded-card bg-surface p-5">
              <Illustration name={p.illustration} size={96} className="size-14 shrink-0 sm:size-16" />
              <div>
                <h3 className="font-headline text-lg font-bold text-ink">{p.title}</h3>
                <p className="mt-1 leading-relaxed text-ink-muted">{p.body}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="mx-auto max-w-6xl scroll-mt-28 px-6 pb-20">
        <div className="max-w-2xl">
          <h2 className="font-headline text-3xl font-bold text-ink sm:text-4xl">How it works</h2>
          <p className="mt-3 text-ink-muted">One system, four views — each person sees exactly what their role needs.</p>
        </div>
        <div role="region" aria-label="EduFlow for each role" tabIndex={0} className="-mx-6 mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto px-6 pb-4 md:mx-0 md:grid md:grid-cols-2 md:overflow-visible md:px-0 md:pb-0">
          {ROLES.map((r) => (
            <div key={r.title} className="w-[85%] shrink-0 snap-center md:w-auto">
              <RoleCard {...r} />
            </div>
          ))}
        </div>
      </section>

      {/* The review step */}
      <section className="mx-auto max-w-6xl px-6 pb-20">
        <div className="grid gap-10 rounded-hero bg-surface p-6 shadow-card sm:p-10 lg:grid-cols-2 lg:items-center">
          <div className="flex flex-col gap-5">
            <h2 className="font-headline text-3xl font-bold text-ink sm:text-4xl">Nothing reaches a family until it&apos;s been reviewed</h2>
            <ol className="flex flex-col gap-3">
              {[
                ["Teacher's note", "Written in their own words. Stays with staff.", "bg-rose-from"],
                ["Administrator's review", "Approves, or sends it back with a note.", "bg-lavender-from"],
                ["Parent summary", "A clear, considered message for the family.", "bg-mint-from"],
              ].map(([t, b, bg], i) => (
                <li key={t} className={`flex items-start gap-4 rounded-card p-4 ${bg}`}>
                  <span aria-hidden className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-ink text-sm font-bold text-white">{i + 1}</span>
                  <span>
                    <span className="block font-semibold text-ink">{t}</span>
                    <span className="text-sm text-ink/75">{b}</span>
                  </span>
                </li>
              ))}
            </ol>
            <p className="leading-relaxed text-ink-muted">
              When an administrator approves the entry, they write the summary the family will see — so staff notes never leave the school.
              If something needs more detail, the administrator sends it back to the teacher with a note instead.
            </p>
          </div>
          <div>
            <Screenshot src="/screenshots/admin-review.png" alt="The administrator's review panel with a parent-facing summary" />
          </div>
        </div>
      </section>

      {/* Privacy built in */}
      <section className="mx-3 overflow-hidden rounded-hero bg-ink text-white sm:mx-4">
        <div className="relative mx-auto max-w-6xl px-6 py-16 sm:px-10 sm:py-20">
          <Illustration name="shield" size={200} className="absolute -top-4 right-4 hidden size-40 opacity-90 md:block" />
          <h2 className="font-headline text-3xl font-bold sm:text-4xl">Privacy built in</h2>
          <ul className="mt-8 grid gap-4 md:grid-cols-2">
            {PRIVACY.map(({ text, icon: Icon }) => (
              <li key={text} className="flex gap-4 rounded-card bg-white/5 p-5 ring-1 ring-white/10">
                <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-mint-to" />
                <span className="text-white/90">{text}</span>
              </li>
            ))}
          </ul>
          <Link href="/security" className="mt-8 inline-flex items-center gap-2 font-semibold text-white underline decoration-white/40 underline-offset-4 hover:decoration-white">
            Read how EduFlow protects learner information <ArrowRight aria-hidden className="size-4" />
          </Link>
        </div>
      </section>

      {/* FAQ */}
      <section aria-labelledby="faq-heading" className="mx-auto grid max-w-6xl gap-8 px-6 pt-20 lg:grid-cols-[1fr_1.6fr]">
        <div className="space-y-3">
          <h2 id="faq-heading" className="font-headline text-3xl font-bold text-ink sm:text-4xl">Questions schools ask</h2>
          <p className="text-ink-muted">
            More detail on our <Link href="/security" className="font-semibold text-ink underline underline-offset-2">security &amp; POPIA page</Link>.
          </p>
        </div>
        <div className="flex flex-col gap-3">
          {FAQ.map(({ q, a }) => (
            <details key={q} className="group rounded-card bg-surface shadow-card">
              <summary className="flex min-h-14 list-none items-center justify-between gap-4 px-5 py-4 font-semibold text-ink [&::-webkit-details-marker]:hidden">
                {q}
                <ChevronDown aria-hidden className="size-5 shrink-0 text-ink-muted transition-transform duration-200 group-open:rotate-180" />
              </summary>
              <p className="px-5 pb-5 leading-relaxed text-ink-muted">{a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Closing CTA */}
      <section className="mx-auto max-w-6xl px-6 py-20">
        <div className="relative overflow-hidden rounded-hero bg-gradient-to-br from-peach-from to-rose-from p-8 sm:p-12">
          <Illustration name="megaphone" size={200} className="absolute -right-4 -bottom-6 size-32 sm:size-44" />
          <div className="relative z-10 flex max-w-xl flex-col gap-5">
            <h2 className="font-headline text-3xl font-bold text-ink sm:text-4xl">See EduFlow with your school&apos;s setup.</h2>
            <p className="text-ink/75">A 30-minute walkthrough with your classes in mind.</p>
            <Button asChild size="lg" className="self-start">
              <Link href="/demo">Request a demo</Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
