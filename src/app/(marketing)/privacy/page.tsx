import type { Metadata } from "next";
import { LegalPage } from "@/components/marketing/LegalPage";
import { contactEmail } from "@/lib/env";

export const metadata: Metadata = {
  title: "Privacy notice · EduFlow",
  description: "How EduFlow handles personal information, including learner data under POPIA.",
  openGraph: { title: "Privacy notice · EduFlow", description: "How EduFlow handles personal information, including learner data under POPIA." },
};

export default function PrivacyPage() {
  const contact = contactEmail();
  return (
    <LegalPage title="Privacy notice" updated="29 December 2026">
      <section className="space-y-2">
        <h2>Who we are</h2>
        <p>
          EduFlow is school-to-home communication software for schools in South Africa, built and run by Miitekk (&quot;we&quot;). For
          information that schools keep in EduFlow about learners, parents and staff, the school is the responsible party and Miitekk
          is an operator acting on the school&apos;s instructions. For information you send us through our demo request form, Miitekk
          is the responsible party.
        </p>
      </section>
      <section className="space-y-2">
        <h2>Demo requests</h2>
        <p>When you request a demo we collect your name, role, school, email address, phone number (if given), approximate number of learners and your message. We also record the time you gave consent and a one-way hash of your network address to prevent abuse.</p>
        <p>We use this information only to contact you about EduFlow. We don&apos;t sell it or use it for unrelated marketing.</p>
        <p>Demo requests are deleted automatically: 12 months after we close them, or 24 months after they were sent if they are still open.</p>
      </section>
      <section className="space-y-2">
        <h2>Information schools keep in EduFlow</h2>
        <p>Schools decide what information to record. This can include learners&apos; names, admission numbers, dates of birth and classes; teachers&apos; observations and the reviewed updates shared with parents; photos and documents attached to updates and announcements; where the school allows it, photos of learners that teachers send to parents, and messages between parents and teachers; homework; marks and report cards; detentions and what incident reports said before they were changed; teachers&apos; learning plans; absences parents report ahead of time; permission slips, with each parent&apos;s answer, name and when they answered; the school calendar; school fee charges and payments the school records; fundraisers and the amount each learner brought; attendance registers; announcements and which parents have read them; and parents&apos; and staff members&apos; names, email addresses and email preferences, and when each parent accepted this policy.</p>
        <p>We process this information only to provide the service: showing each person only what their role allows, sending account, alert, absence and announcement emails, and notifications to phones where the person turned them on, and keeping an audit log of key actions. We don&apos;t sell it or use it for advertising. Miitekk&apos;s platform administrators can view school records only to set up and support the school.</p>
        <p>Schools and parents can record learners&apos; emergency contacts and health information, such as allergies, conditions and medication. The school is the responsible party for this information. It is visible only to the school&apos;s administrators, to the staff who work with the learner and to the learner&apos;s parents; Miitekk&apos;s platform administrators cannot view it. Every change is recorded in the audit log with who made it, without copying the health information itself.</p>
        <p>Schools can correct records, withdraw learners who leave, and remove announcements, attached files, photos, learning plans and emergency contacts. Updates, detentions, messages and attendance can&apos;t be deleted one by one. How long records are kept, and how they are deleted when a school stops using EduFlow, is set out in each school&apos;s agreement with Miitekk.</p>
        <p>If a school lets teachers and parents contact each other directly, a photo can be seen by that learner&apos;s linked parents, and a message by the parent in the conversation. The learner&apos;s class teachers and the school&apos;s administrators can see both, and a grade head can see the photos. Photos are resized before they are sent, which removes hidden details such as where they were taken. The school is responsible for having permission to photograph learners.</p>
        <p>If a school uses EduFlow for fees, only its administrators and the learner&apos;s linked parents can see a learner&apos;s fee account; teachers cannot. The school can email linked parents a reminder about overdue fees, which does not say how much is owed. EduFlow does not take payments and does not store parents&apos; card or bank details.</p>
        <p>If a school records a fundraiser, only the teachers of the class that recorded the money and the school&apos;s administrators can see what each learner brought. This stays so after a learner changes class. Parents see only the total for the school.</p>
        <p>Learners are children. EduFlow stores a learner&apos;s name, admission number, class and enrolment status so the school can run the register and issue a link code. Other information — date of birth, emergency contacts, health notes, teacher updates and attachments — is processed only after a parent or guardian records consent (who consented, when, and which version of this notice). A parent can withdraw that consent in EduFlow; further processing of that extra information then stops. Date of birth and free-text contact notes are optional and should be collected only when the school has a clear need.</p>
        <p>When a parent enters a link code, we record whether it worked, with a one-way hash of their network address, to stop codes being guessed.</p>
        <p>To stop passwords being guessed, we also record failed sign-ins and password-reset requests for about a day, using one-way hashes of the email and network address.</p>
      </section>
      <section className="space-y-2">
        <h2>Service providers</h2>
        <ul>
          <li>Vercel: application hosting</li>
          <li>Supabase: database, sign-in and file storage</li>
          <li>Resend: sending account, alert and announcement emails</li>
          <li>Apple, Google, Microsoft or Mozilla, depending on the device: delivering notifications, encrypted, to people who turn them on</li>
        </ul>
        <p>These providers store and process information outside South Africa, including in the European Union and the United States. We use them under data processing terms that require them to protect it.</p>
      </section>
      <section className="space-y-2">
        <h2>Security</h2>
        <p>Each school&apos;s records are kept separate from other schools&apos; by rules in the database itself, connections are encrypted, and access is limited by role. If we have reason to believe personal information was accessed without authority, we tell the affected school without undue delay so it can inform the people concerned and the Information Regulator.</p>
      </section>
      <section className="space-y-2">
        <h2>Your rights</h2>
        <p>You may ask to see, correct or delete your personal information, or object to how it is used. Parents should contact their child&apos;s school first, or use the options below; schools can ask us to help.{contact ? <> You can reach us at <a href={`mailto:${contact}`}>{contact}</a>.</> : null}</p>
        <p>A parent linked to a learner who is at the school can open the child&apos;s page in EduFlow and save a copy of the information shown to parents about that child. Records only staff can see, such as detentions and reports the school did not share, are not in it; ask the school for those.</p>
        <p>On the same page a parent can make a deletion request for the child&apos;s records. The school decides, because it may have to keep some records by law, and must give a reason if it refuses. If it agrees, the learner&apos;s record is deleted from EduFlow with their reports, detentions, marks, report cards, messages, photos and files, attendance, contacts, health information, fees, permission slip answers and fundraiser amounts. The audit log keeps only what was done, by whom and when. Not deleted: the parents&apos; own accounts, announcements that mention or show the learner, emails already sent, and backups until they expire.</p>
        <p>You may also lodge a complaint with the Information Regulator of South Africa.</p>
      </section>
    </LegalPage>
  );
}
