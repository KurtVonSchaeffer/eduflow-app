import type { Metadata } from "next";
import { DemoRequestForm } from "@/features/demo-requests/components/DemoRequestForm";

export const metadata: Metadata = {
  title: "Request a demo · EduFlow",
  description: "Book a 30-minute walkthrough of EduFlow for your school.",
  openGraph: { title: "Request a demo · EduFlow", description: "Book a 30-minute walkthrough of EduFlow for your school." },
};

export default function DemoPage() {
  return (
    <div className="max-w-6xl mx-auto px-6 py-16 grid gap-12 lg:grid-cols-2">
      <div className="space-y-5">
        <h1 className="font-headline text-4xl font-extrabold tracking-tight text-on-surface">Request a demo</h1>
        <p className="text-lg text-on-surface-variant leading-relaxed">
          A 30-minute walkthrough with your school&apos;s classes in mind. We&apos;ll show you how the office, teachers,
          administrators and parents each use EduFlow — and answer your questions about privacy and setup.
        </p>
        <ul className="space-y-2 text-on-surface">
          <li className="flex gap-3"><span className="material-symbols-outlined text-primary">schedule</span>About 30 minutes, online</li>
          <li className="flex gap-3"><span className="material-symbols-outlined text-primary">groups</span>Bring anyone from your office or leadership team</li>
          <li className="flex gap-3"><span className="material-symbols-outlined text-primary">mail</span>We reply within two working days</li>
        </ul>
      </div>
      <DemoRequestForm />
    </div>
  );
}
