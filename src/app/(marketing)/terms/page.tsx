import type { Metadata } from "next";
import { LegalPage } from "@/components/marketing/LegalPage";

export const metadata: Metadata = {
  title: "Terms of use · EduFlow",
  description: "Terms for using EduFlow.",
  openGraph: { title: "Terms of use · EduFlow", description: "Terms for using EduFlow." },
};

export default function TermsPage() {
  return (
    <LegalPage title="Terms of use" updated="13 November 2026">
      <section className="space-y-2">
        <h2>The service</h2>
        <p>EduFlow is built and run by Miitekk (&quot;we&quot;). It lets schools manage class lists, attendance and announcements, link parents to their children, and share reviewed updates with families. Each school&apos;s use is also governed by its agreement with Miitekk, including how its information is handled when it stops using EduFlow.</p>
      </section>
      <section className="space-y-2">
        <h2>Acceptable use</h2>
        <ul>
          <li>Use EduFlow only for your school&apos;s legitimate purposes.</li>
          <li>Keep your password private and don&apos;t share accounts.</li>
          <li>Don&apos;t try to access information your role doesn&apos;t allow, or interfere with the service.</li>
        </ul>
      </section>
      <section className="space-y-2">
        <h2>Schools&apos; responsibilities</h2>
        <p>Schools are responsible for the accuracy and lawfulness of the information they enter, for deciding who gets access, and for meeting their own obligations under POPIA.</p>
      </section>
      <section className="space-y-2">
        <h2>Availability and changes</h2>
        <p>We work to keep EduFlow available and secure but can&apos;t promise uninterrupted service. We may update the service and these terms, and will give notice of significant changes.</p>
      </section>
      <section className="space-y-2">
        <h2>Liability</h2>
        <p>To the extent the law allows, Miitekk is not liable for indirect or consequential loss arising from use of the service.</p>
      </section>
      <section className="space-y-2">
        <h2>Governing law</h2>
        <p>These terms are governed by the laws of the Republic of South Africa.</p>
      </section>
    </LegalPage>
  );
}
