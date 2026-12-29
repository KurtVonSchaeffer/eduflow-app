import type { Metadata } from "next";
import { ArrowRight, ChevronDown, ClipboardCheck, Database, History, LockKeyhole, PenLine, Scale, ShieldCheck, UserCheck, Users, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { LogMock, NotificationCard, ParentMock, ParentScreen, PhoneFrame, RegisterMock, ReviewMock, ReviewPill, RosterMock } from "@/components/marketing/mockups";
import { FloatingObjects } from "@/components/marketing/motion";
import { Button } from "@/components/ui/button";
import { Illustration, type IllustrationName } from "@/components/ui/illustration";
import { gradientBg } from "@/components/ui/tone-classes";
import { cn } from "@/lib/cn";
import type { Tone } from "@/styles/tokens";

export const metadata: Metadata = {
  title: "EduFlow | Teachers' admin, made simple",
  description:
    "Registers, marks, reports, homework and permission slips in one place, with parents kept up to date. Built for South African schools.",
  openGraph: {
    title: "EduFlow | Teachers' admin, made simple",
    description: "Registers, marks, reports, homework and permission slips in one place, with parents kept up to date.",
  },
};

const ROLES: { title: string; body: string; tone: Tone; mock: ReactNode; illustration: IllustrationName; className: string }[] = [
  {
    title: "School office",
    body: "Import your learner list from a spreadsheet, invite staff by email, and give every learner a link code to send home to their parents.",
    tone: "lavender",
    mock: <RosterMock />,
    illustration: "folder",
    className: "md:col-span-3",
  },
  {
    title: "Teachers",
    body: "Do the day's admin for the classes you teach. Observation types fit your learners' phase, from Foundation to FET, and your notes stay with staff.",
    tone: "mint",
    mock: <LogMock />,
    illustration: "pencil",
    className: "md:col-span-3",
  },
  {
    title: "Administrators",
    body: "Review each observation before it goes home, with wording guidance for the learner's age. Check report cards, then release them to parents.",
    tone: "rose",
    mock: <ReviewMock />,
    illustration: "check",
    className: "md:col-span-3 lg:col-span-4",
  },
  {
    title: "Parents",
    body: "Sign up with your child's link code, then see homework, attendance, report cards and updates for your own children, never anyone else's.",
    tone: "peach",
    mock: <ParentMock />,
    illustration: "bell",
    className: "md:col-span-3 lg:col-span-2",
  },
];

const PROBLEMS: { title: string; body: string; illustration: IllustrationName }[] = [
  { title: "The same work, done twice", body: "Marks go into a spreadsheet, then get typed out again for the report.", illustration: "pencil" },
  { title: "Paper slips go missing", body: "Permission slips and notes get lost between school and home, and teachers chase the replies.", illustration: "clipboard" },
  { title: "Group chats mix everyone together", body: "Class WhatsApp groups put every family's business in front of every other family.", illustration: "chat" },
];

/** What a teacher can do today. Only list what is live. */
const TEACHER_TASKS: { title: string; body: string }[] = [
  { title: "Registers", body: "Everyone starts as present. Tap the learners who aren't, then save." },
  { title: "Marks and reports", body: "Paste marks from your spreadsheet. EduFlow adds them up into each learner's term report." },
  { title: "Homework", body: "Set it once and every linked parent in the class can see it, with the due date." },
  { title: "Permission slips", body: "Parents answer yes or no on their phone. You see who has answered and can remind the rest." },
  { title: "Learning plans", body: "Keep your PDF, Word and Excel plans by term and year, and share them with teachers at your school." },
  { title: "Notes and detentions", body: "Record what happened when it happens. Each learner's record is there if the school needs it later." },
];

const EXTRAS: { title: string; body: string; illustration: IllustrationName; tone: Tone }[] = [
  { title: "News and calendar", body: "Post news and dates for the whole school, one grade or one class. People see only what's meant for them.", illustration: "megaphone", tone: "sky" },
  { title: "Fees and fundraisers", body: "Charge fees and record what's been paid. Parents see their own child's account. EduFlow doesn't take payments.", illustration: "clipboard", tone: "peach" },
  { title: "Spreadsheet import", body: "Upload your learner list as a CSV, check the preview, then confirm. Nothing is saved unless every row is valid.", illustration: "folder", tone: "mint" },
  { title: "Grade heads", body: "Give a teacher a read-only view of their whole grade: classes, learners and what's waiting for review.", illustration: "star", tone: "lavender" },
];

const STEPS: { title: string; body: string; icon: LucideIcon; tone: Tone }[] = [
  { title: "Teacher's note", body: "Written in their own words. Stays with staff.", icon: PenLine, tone: "mint" },
  { title: "Administrator's review", body: "Approves, or sends it back with a note.", icon: ClipboardCheck, tone: "lavender" },
  { title: "Parent summary", body: "A clear, considered message for the family.", icon: Users, tone: "peach" },
];

const PRIVACY: { text: string; icon: LucideIcon }[] = [
  { text: "Staff and parents only ever reach their own school's information, enforced in the database itself.", icon: ShieldCheck },
  { text: "Teachers see only their classes; parents see only their own children.", icon: Users },
  { text: "Parent link codes are single-purpose, revocable and never stored in readable form.", icon: LockKeyhole },
  { text: "Key actions are recorded in an audit log that can't be edited.", icon: UserCheck },
];

const PROOF: { text: string; icon: LucideIcon }[] = [
  { text: "Teachers' notes reviewed before they go home", icon: ClipboardCheck },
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
    q: "What can go to parents without a review?",
    a: "Homework, permission slips, announcements, attendance and any marks a teacher chooses to share. Photos and direct messages too, if your school switches them on. A teacher's notes about a learner are reviewed first, and report cards go out only when the office releases them.",
  },
  {
    q: "Does EduFlow take payments?",
    a: "No. The office charges fees and records what's been paid, and parents see their own child's account. Money is still paid the way your school does it now.",
  },
  {
    q: "Can teachers message parents directly?",
    a: "Only if your school switches it on. By default, teachers write notes for staff, and an administrator reviews each entry and writes the summary the family sees. A school can also let class teachers send photos and messages straight to parents, and parents write back. Administrators can see all of them.",
  },
  {
    q: "Will parents know when there's something new?",
    a: "Yes. Parents get a short email when there's something new, such as an update, homework, a permission slip or a report card, with a link to sign in. The email never contains the details. The school can switch these emails off, and so can each parent.",
  },
  {
    q: "Can we bring our existing learner list?",
    a: "Yes. Download the template, fill it in from your spreadsheet and upload it. You'll see a preview of new, updated and invalid rows before anything is saved, and the import only goes ahead if every row is valid.",
  },
  {
    q: "Does it work the same way for Grade R and Grade 12?",
    a: "No, it adapts. Each school sets its phases (Foundation, Intermediate, Senior and FET by default). Teachers see observation types for the learner's phase, and administrators see age-appropriate wording guidance when they write for parents.",
  },
  {
    q: "Who can see a learner's information?",
    a: "Staff at the learner's own school, limited by role: teachers see only the classes they're assigned to (grade heads can also view their grade, read-only), and parents see only the children linked to their account.",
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
      {/* Hero: one authored moment: the phone rises in, the objects settle around it. */}
      <section className="relative mx-3 mt-4 overflow-hidden rounded-[40px] bg-gradient-to-br from-mint-to via-sky-from to-lavender-to sm:mx-4">
        <div aria-hidden className="pointer-events-none absolute -top-40 -left-32 size-[34rem] rounded-full bg-peach-to/60 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -right-24 -bottom-48 size-[30rem] rounded-full bg-rose-to/50 blur-3xl" />
        <div className="relative mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] items-center gap-10 px-6 pt-14 pb-0 sm:px-10 lg:grid-cols-[1.1fr_1fr] lg:gap-6 lg:pt-20">
          <div className="relative z-10 flex flex-col gap-7 lg:pb-24">
            <h1 className="font-headline text-[2.3rem] leading-[0.98] min-[380px]:text-[2.75rem] font-extrabold tracking-[-0.035em] text-ink sm:text-6xl lg:text-[4.4rem] xl:text-[4.75rem]">
              Teachers&apos; admin, made{" "}
              <span className="inline-block -rotate-2 rounded-full bg-ink px-4 pt-1 pb-3 text-white sm:px-5 sm:pb-4">simple.</span>
            </h1>
            <p className="max-w-lg text-lg leading-relaxed text-ink/80 sm:text-xl">
              Registers, marks, reports, homework and permission slips in one place, with parents kept up to date. Built for South African schools.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button asChild size="lg" className="h-14 px-8 text-base">
                <Link href="/demo">Request a demo <ArrowRight aria-hidden className="size-4" /></Link>
              </Button>
              <Button asChild size="lg" variant="ghost" className="h-14 bg-surface/70 px-8 text-base hover:bg-surface">
                <Link href="/auth/login">Sign in</Link>
              </Button>
            </div>
            <ul className="flex flex-wrap gap-2" aria-label="Who uses EduFlow">
              {(["Office", "Teachers", "Administrators", "Parents"] as const).map((r, i) => (
                <li key={r} className={cn("rounded-full px-4 py-2 text-sm font-semibold text-ink", ["bg-lavender-from", "bg-mint-from", "bg-rose-from", "bg-peach-from"][i])}>
                  {r}
                </li>
              ))}
            </ul>
          </div>

          <div className="relative flex justify-center pb-10 lg:pb-0">
            <div className="hero-rise relative">
              <PhoneFrame label="EduFlow on a parent's phone: their child's card and three approved updates" className="-rotate-3 max-[379px]:w-[252px] lg:translate-y-10">
                <ParentScreen />
              </PhoneFrame>
              <NotificationCard className="hero-pop absolute bottom-52 -left-32 hidden sm:flex lg:-left-48" />
              <ReviewPill className="hero-pop absolute top-40 -right-12 hidden sm:flex [animation-delay:250ms] lg:-right-24" />
            </div>
            <FloatingObjects
              items={[
                { name: "book", className: "absolute -top-6 right-0 size-28 sm:size-40 lg:-right-6", size: 200 },
                { name: "star", className: "absolute top-16 -left-10 hidden size-28 sm:block lg:-left-14", size: 160 },
                { name: "bell", className: "absolute right-0 bottom-28 hidden size-24 lg:block", size: 120 },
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
      <section className="mx-auto grid max-w-6xl gap-10 px-6 py-24 lg:grid-cols-[1fr_1.4fr] lg:gap-16">
        <h2 className="max-w-md font-headline text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">School admin shouldn&apos;t eat into teaching time</h2>
        <ul className="flex flex-col gap-3">
          {PROBLEMS.map((p) => (
            <li key={p.title} className="flex items-center gap-5 rounded-[26px] bg-surface p-5 shadow-card">
              <Illustration name={p.illustration} size={120} className="size-16 shrink-0 sm:size-20" />
              <div>
                <h3 className="font-headline text-lg font-bold text-ink">{p.title}</h3>
                <p className="mt-1 leading-relaxed text-ink-muted">{p.body}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* What teachers get done, beside the register they use every morning */}
      <section id="for-teachers" aria-labelledby="teachers-heading" className="mx-3 scroll-mt-28 overflow-hidden rounded-[40px] bg-gradient-to-br from-mint-from to-mint-to sm:mx-4">
        <div className="mx-auto grid max-w-6xl gap-12 px-6 py-20 sm:px-10 lg:grid-cols-[1fr_1.5fr] lg:gap-16">
          <div>
            <h2 id="teachers-heading" className="font-headline text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">A teacher&apos;s day, in one place</h2>
            <p className="mt-4 max-w-md text-lg text-ink/80">On a phone or a computer, with nothing to install.</p>
            <div className="mt-8 max-w-sm"><RegisterMock /></div>
          </div>
          <ul className="grid content-start gap-x-10 sm:grid-cols-2">
            {TEACHER_TASKS.map((task) => (
              <li key={task.title} className="border-t border-ink/15 py-6">
                <h3 className="font-headline text-xl font-bold text-ink">{task.title}</h3>
                <p className="mt-2 leading-relaxed text-ink/80">{task.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* How it works: a bento of the four roles, each with its real screen */}
      <section id="how-it-works" className="mx-auto max-w-6xl scroll-mt-28 px-6 py-24">
        <div className="max-w-2xl">
          <h2 className="font-headline text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">How it works</h2>
          <p className="mt-4 text-lg text-ink-muted">One system, four views. Each person sees exactly what their role needs.</p>
        </div>
        <div className="mt-12 grid gap-4 md:grid-cols-6">
          {ROLES.map((r) => (
            <article key={r.title} className={cn("relative flex flex-col gap-6 overflow-hidden rounded-[32px] p-6 sm:p-8", gradientBg[r.tone], r.className)}>
              <Illustration name={r.illustration} size={160} className="pointer-events-none absolute -top-3 -right-3 size-24 opacity-95 sm:size-28" />
              <div className="relative max-w-sm pr-16">
                <h3 className="font-headline text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">{r.title}</h3>
                <p className="mt-2 leading-relaxed text-ink/80">{r.body}</p>
              </div>
              <div className="relative mt-auto">{r.mock}</div>
            </article>
          ))}
        </div>
      </section>

      {/* Everything else a school asked for, stated plainly */}
      <section aria-labelledby="extras-heading" className="mx-auto max-w-6xl px-6 pb-24">
        <h2 id="extras-heading" className="max-w-2xl font-headline text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">Set up for how your school runs</h2>
        <p className="mt-4 max-w-2xl text-lg text-ink-muted">Phases, observation types and wording guidance are set per school, with sensible defaults to start from.</p>
        <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {EXTRAS.map((e) => (
            <li key={e.title} className={cn("relative flex min-h-64 flex-col justify-end overflow-hidden rounded-[32px] p-6", gradientBg[e.tone])}>
              <Illustration name={e.illustration} size={160} className="pointer-events-none absolute -top-2 -right-2 size-28 rotate-6 drop-shadow-[0_18px_24px_rgb(14_17_22/0.16)]" />
              <h3 className="font-headline text-2xl font-extrabold tracking-tight text-ink">{e.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink/80">{e.body}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* The review step */}
      <section className="mx-3 overflow-hidden rounded-[40px] bg-gradient-to-br from-lavender-from to-lavender-to sm:mx-4">
        <div className="mx-auto max-w-6xl px-6 py-20 sm:px-10">
          <h2 className="max-w-3xl font-headline text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">Teachers&apos; notes are reviewed before a family sees them</h2>
          <ol className="mt-12 grid gap-4 md:grid-cols-3">
            {STEPS.map(({ title, body, icon: Icon, tone }, i) => (
              <li key={title} className="relative flex flex-col gap-4 rounded-[28px] bg-surface p-6 shadow-float">
                <div className="flex items-center justify-between">
                  <span className={cn("inline-flex size-14 items-center justify-center rounded-2xl text-ink", gradientBg[tone])}>
                    <Icon aria-hidden className="size-6" />
                  </span>
                  <span aria-hidden className="font-headline text-5xl font-extrabold text-ink/10">{i + 1}</span>
                </div>
                <div>
                  <p className="font-headline text-xl font-bold text-ink">{title}</p>
                  <p className="mt-1 text-ink-muted">{body}</p>
                </div>
                {i < STEPS.length - 1 && (
                  <ArrowRight aria-hidden className="absolute top-1/2 -right-5 z-10 hidden size-6 -translate-y-1/2 rounded-full bg-ink p-1 text-white md:block" />
                )}
              </li>
            ))}
          </ol>
          <p className="mt-10 max-w-2xl text-lg leading-relaxed text-ink/80">
            When an administrator approves the entry, they write the summary the family will see, so staff notes never leave the school.
            If something needs more detail, the administrator sends it back to the teacher with a note instead.
          </p>
        </div>
      </section>

      {/* Privacy built in */}
      <section className="mx-3 mt-4 overflow-hidden rounded-[40px] bg-ink text-white sm:mx-4">
        <div className="relative mx-auto max-w-6xl px-6 py-20 sm:px-10">
          <div aria-hidden className="pointer-events-none absolute -top-24 right-0 size-96 rounded-full bg-mint-to/25 blur-3xl" />
          <Illustration name="shield" size={240} className="absolute top-6 right-6 hidden size-48 md:block" />
          <h2 className="relative font-headline text-4xl font-extrabold tracking-tight sm:text-5xl">Privacy built in</h2>
          <ul className="relative mt-10 grid gap-4 md:grid-cols-2">
            {PRIVACY.map(({ text, icon: Icon }) => (
              <li key={text} className="flex gap-4 rounded-[24px] bg-white/[0.06] p-6 ring-1 ring-white/10">
                <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-mint-to text-ink">
                  <Icon aria-hidden className="size-5" />
                </span>
                <span className="text-white/90">{text}</span>
              </li>
            ))}
          </ul>
          <Link href="/security" className="relative mt-10 inline-flex items-center gap-2 font-semibold text-white underline decoration-white/40 underline-offset-4 hover:decoration-white">
            Read how EduFlow protects learner information <ArrowRight aria-hidden className="size-4" />
          </Link>
        </div>
      </section>

      {/* FAQ */}
      <section aria-labelledby="faq-heading" className="mx-auto grid max-w-6xl gap-8 px-6 pt-24 lg:grid-cols-[1fr_1.6fr]">
        <div className="space-y-3">
          <h2 id="faq-heading" className="font-headline text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">Questions schools ask</h2>
          <p className="text-ink-muted">
            More detail on our <Link href="/security" className="font-semibold text-ink underline underline-offset-2">security &amp; POPIA page</Link>.
          </p>
        </div>
        <div className="flex flex-col gap-3">
          {FAQ.map(({ q, a }) => (
            <details key={q} className="group rounded-[24px] bg-surface shadow-card">
              <summary className="flex min-h-16 list-none items-center justify-between gap-4 px-6 py-4 font-semibold text-ink [&::-webkit-details-marker]:hidden">
                {q}
                <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-surface-muted transition-transform duration-200 group-open:rotate-180">
                  <ChevronDown aria-hidden className="size-4 text-ink" />
                </span>
              </summary>
              <p className="px-6 pb-6 leading-relaxed text-ink-muted">{a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Closing CTA */}
      <section className="mx-auto max-w-6xl px-6 py-24">
        <div className="relative overflow-hidden rounded-[40px] bg-gradient-to-br from-peach-to via-rose-to to-lavender-to p-8 sm:p-14">
          <Illustration name="megaphone" size={240} className="absolute -right-6 -bottom-8 size-40 sm:size-56" />
          <div className="relative z-10 flex max-w-xl flex-col gap-6">
            <h2 className="font-headline text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">See EduFlow with your school&apos;s setup.</h2>
            <p className="text-lg text-ink/80">A 30-minute walkthrough with your classes in mind.</p>
            <Button asChild size="lg" className="h-14 self-start px-8 text-base">
              <Link href="/demo">Request a demo <ArrowRight aria-hidden className="size-4" /></Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
