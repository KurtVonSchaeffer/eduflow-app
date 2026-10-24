import type { Metadata } from "next";
import Link from "next/link";
import { RoleCard } from "@/components/marketing/RoleCard";
import { Screenshot } from "@/components/marketing/Screenshot";

export const metadata: Metadata = {
  title: "EduFlow — school-to-home communication your staff can trust",
  description:
    "EduFlow connects your office, teachers and parents — with every update reviewed before it reaches a family. Built for South African schools.",
  openGraph: {
    title: "EduFlow — school-to-home communication your staff can trust",
    description: "Class lists, parent link codes and admin-reviewed updates in one place.",
  },
};

const primary = "bg-gradient-to-br from-black to-[#131b2e] text-white font-headline font-bold py-3.5 px-6 rounded-xl";
const secondary = "font-headline font-bold py-3.5 px-6 rounded-xl border border-outline-variant/30 text-on-surface";

const ROLES = [
  {
    title: "School office",
    body: "Keep class lists up to date, invite staff by email, and give every learner a one-time link code to send home to their parents.",
    shot: "/screenshots/admin-students.png",
    alt: "Student list in the EduFlow administrator portal",
  },
  {
    title: "Teachers",
    body: "Log incidents and positive observations for the classes you teach — and only those classes. Your notes stay with staff.",
    shot: "/screenshots/teacher-incident.png",
    alt: "A teacher logging an observation in EduFlow",
  },
  {
    title: "Administrators",
    body: "Review every entry before it goes home. Write the wording parents will see, or send it back to the teacher with a note.",
    shot: "/screenshots/admin-review.png",
    alt: "An administrator reviewing an incident before sharing it with parents",
  },
  {
    title: "Parents",
    body: "Sign up with your child's link code and see updates about your own children — never anyone else's.",
    shot: "/screenshots/parent-child.png",
    alt: "A parent viewing approved updates about their child",
  },
];

export default function HomePage() {
  return (
    <>
      <section className="max-w-6xl mx-auto px-6 pt-16 pb-20 grid gap-12 lg:grid-cols-2 lg:items-center">
        <div className="space-y-6">
          <h1 className="font-headline text-4xl md:text-5xl font-extrabold tracking-tight text-on-surface leading-tight">
            School-to-home communication your staff can trust.
          </h1>
          <p className="text-lg text-on-surface-variant leading-relaxed">
            EduFlow connects your office, teachers and parents — with every update reviewed before it reaches a family.
          </p>
          <div className="flex flex-wrap gap-4">
            <Link href="/demo" className={primary}>Request a demo</Link>
            <Link href="/auth/login" className={secondary}>Sign in</Link>
          </div>
        </div>
        <Screenshot src="/screenshots/parent-child.png" alt="A parent's view of their child's approved updates in EduFlow" />
      </section>

      <section className="bg-surface-container-low">
        <div className="max-w-6xl mx-auto px-6 py-16 space-y-8">
          <h2 className="font-headline text-3xl font-bold text-on-surface">Getting updates home shouldn&apos;t be this hard</h2>
          <ul className="grid gap-6 md:grid-cols-3">
            {[
              ["Notes go missing", "Paper slips and loose emails get lost between school and home."],
              ["Group chats mix everyone together", "Class WhatsApp groups put every family's business in front of every other family."],
              ["Teachers worry about what goes home", "A quick note written in a busy moment can reach a parent before anyone has checked it."],
            ].map(([title, body]) => (
              <li key={title} className="bg-surface-container-lowest rounded-xl p-6 border border-outline-variant/10">
                <p className="font-headline font-bold text-on-surface">{title}</p>
                <p className="mt-2 text-sm text-on-surface-variant leading-relaxed">{body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="how-it-works" className="max-w-6xl mx-auto px-6 py-20 space-y-12 scroll-mt-20">
        <div className="max-w-2xl space-y-3">
          <h2 className="font-headline text-3xl font-bold text-on-surface">How it works</h2>
          <p className="text-on-surface-variant">One system, four views — each person sees exactly what their role needs.</p>
        </div>
        <div className="grid gap-12 md:grid-cols-2">
          {ROLES.map((r) => <RoleCard key={r.title} {...r} />)}
        </div>
      </section>

      <section className="bg-surface-container-low">
        <div className="max-w-6xl mx-auto px-6 py-20 grid gap-12 lg:grid-cols-2 lg:items-center">
          <div className="space-y-5">
            <h2 className="font-headline text-3xl font-bold text-on-surface">Nothing reaches a family until it&apos;s been reviewed</h2>
            <p className="text-on-surface-variant leading-relaxed">
              Teachers write what happened in their own words. That record stays with staff. When an administrator approves the
              entry, they write the summary the family will see — so parents get a clear, considered message, and staff notes never
              leave the school.
            </p>
            <p className="text-on-surface-variant leading-relaxed">
              If something needs more detail, the administrator sends it back to the teacher with a note instead.
            </p>
          </div>
          <Screenshot src="/screenshots/admin-review.png" alt="The administrator's review panel with a parent-facing summary" />
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-6 py-20 space-y-8">
        <h2 className="font-headline text-3xl font-bold text-on-surface">Privacy built in</h2>
        <ul className="grid gap-4 md:grid-cols-2">
          {[
            "Staff and parents only ever reach their own school's information, enforced in the database itself.",
            "Teachers see only their classes; parents see only their own children.",
            "Parent link codes are single-purpose, revocable and never stored in readable form.",
            "Key actions are recorded in an audit log that can't be edited.",
          ].map((t) => (
            <li key={t} className="flex gap-3 text-on-surface">
              <span className="material-symbols-outlined text-primary">verified_user</span>
              {t}
            </li>
          ))}
        </ul>
        <Link href="/security" className="inline-block font-headline font-bold text-primary hover:underline">
          Read how EduFlow protects learner information →
        </Link>
      </section>

      <section className="bg-gradient-to-br from-black to-[#131b2e] text-white">
        <div className="max-w-6xl mx-auto px-6 py-16 flex flex-col md:flex-row gap-6 md:items-center md:justify-between">
          <h2 className="font-headline text-3xl font-bold">See EduFlow with your school&apos;s setup.</h2>
          <Link href="/demo" className="bg-white text-black font-headline font-bold py-3.5 px-6 rounded-xl">Request a demo</Link>
        </div>
      </section>
    </>
  );
}
