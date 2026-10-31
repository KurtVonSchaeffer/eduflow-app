import { Clock, Mail, Users } from "lucide-react";
import type { Metadata } from "next";
import { Illustration } from "@/components/ui/illustration";
import { DemoRequestForm } from "@/features/demo-requests/components/DemoRequestForm";

export const metadata: Metadata = {
  title: "Request a demo · EduFlow",
  description: "Book a 30-minute walkthrough of EduFlow for your school.",
  openGraph: { title: "Request a demo · EduFlow", description: "Book a 30-minute walkthrough of EduFlow for your school." },
};

const POINTS = [
  { icon: Clock, text: "About 30 minutes, online" },
  { icon: Users, text: "Bring anyone from your office or leadership team" },
  { icon: Mail, text: "We reply within two working days" },
];

export default function DemoPage() {
  return (
    <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10 sm:px-6 sm:py-16 lg:grid-cols-2 lg:gap-8">
      <section className="relative overflow-hidden rounded-hero bg-gradient-to-br from-peach-from to-peach-to p-6 sm:p-10">
        <Illustration name="calendar" size={140} className="pointer-events-none absolute -right-4 -bottom-4 opacity-90 sm:right-6 sm:bottom-6" />
        <div className="relative space-y-5">
          <h1 className="font-headline text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">Request a demo</h1>
          <p className="max-w-prose text-lg leading-relaxed text-ink/80">
            A 30-minute walkthrough with your school&apos;s classes in mind. We&apos;ll show you how the office, teachers,
            administrators and parents each use EduFlow — and answer your questions about privacy and setup.
          </p>
          <ul className="space-y-3 pb-28 text-ink lg:pb-0">
            {POINTS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3">
                <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-surface/70">
                  <Icon aria-hidden className="size-5" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
      </section>
      <DemoRequestForm />
    </div>
  );
}
