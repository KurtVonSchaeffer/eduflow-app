"use client";

import { HeartPulse, Mail, Phone } from "lucide-react";
import type { ReactNode } from "react";
import { Chip } from "@/components/ui/chip";
import type { Contact, Medical } from "@/features/learner-care/queries";
import { telHref } from "@/features/learner-care/schemas";
import { useT } from "@/lib/i18n/client";

/** Allergies and conditions first, in a rose callout, only when something is recorded. */
export function HealthCallout({ medical }: { medical: Medical | null }) {
  const t = useT();
  if (!medical || (!medical.allergies && !medical.conditions)) return null;
  return (
    <div className="flex gap-3 rounded-card bg-rose-from p-4 text-ink" data-testid="health-callout">
      <HeartPulse aria-hidden className="mt-0.5 size-5 shrink-0 text-rose-ink" />
      <dl className="flex min-w-0 flex-col gap-2 text-sm">
        {medical.allergies && (
          <div>
            <dt className="font-bold text-rose-ink">{t("Allergies")}</dt>
            <dd className="break-words whitespace-pre-wrap">{medical.allergies}</dd>
          </div>
        )}
        {medical.conditions && (
          <div>
            <dt className="font-bold text-rose-ink">{t("Conditions")}</dt>
            <dd className="break-words whitespace-pre-wrap">{medical.conditions}</dd>
          </div>
        )}
      </dl>
    </div>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-semibold text-ink-muted">{label}</dt>
      <dd className="break-words whitespace-pre-wrap text-sm text-ink">{children}</dd>
    </div>
  );
}

function PhoneLink({ phone }: { phone: string }) {
  return (
    <a href={telHref(phone)} className="inline-flex min-h-11 items-center gap-2 font-semibold text-ink underline underline-offset-4">
      <Phone aria-hidden className="size-4 shrink-0" />
      {phone}
    </a>
  );
}

/** Medication, doctor and notes (allergies and conditions live in HealthCallout). */
export function MedicalDetails({ medical }: { medical: Medical | null }) {
  const t = useT();
  const has = medical && (medical.medication || medical.doctorName || medical.doctorPhone || medical.notes);
  if (!has) return null;
  return (
    <dl className="grid gap-3 sm:grid-cols-2">
      {medical.medication && <Detail label={t("Medication")}>{medical.medication}</Detail>}
      {(medical.doctorName || medical.doctorPhone) && (
        <Detail label={t("Doctor")}>
          {medical.doctorName && <span className="block">{medical.doctorName}</span>}
          {medical.doctorPhone && <PhoneLink phone={medical.doctorPhone} />}
        </Detail>
      )}
      {medical.notes && (
        <Detail label={t("Other notes")}>
          <span className="block">{medical.notes}</span>
        </Detail>
      )}
    </dl>
  );
}

export function ContactItem({ contact, actions }: { contact: Contact; actions?: ReactNode }) {
  const t = useT();
  return (
    <li className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0" data-testid="contact-item">
      <div className="flex flex-wrap items-center gap-2">
        <p className="min-w-0 font-semibold break-words text-ink">{contact.name}</p>
        <Chip>{contact.relationship}</Chip>
        {contact.isEmergency && <Chip tone="rose">{t("Emergency")}</Chip>}
      </div>
      <div className="flex flex-col text-sm">
        <PhoneLink phone={contact.phone} />
        {contact.altPhone && <PhoneLink phone={contact.altPhone} />}
        {contact.email && (
          <a href={`mailto:${contact.email}`} className="inline-flex min-h-11 min-w-0 items-center gap-2 break-all text-ink underline underline-offset-4">
            <Mail aria-hidden className="size-4 shrink-0" />
            {contact.email}
          </a>
        )}
      </div>
      {contact.notes && <p className="text-sm break-words whitespace-pre-wrap text-ink-muted">{contact.notes}</p>}
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </li>
  );
}

/** Read-only view for teachers and grade heads. */
export function CareReadOnly({ contacts, medical }: { contacts: Contact[]; medical: Medical | null }) {
  const t = useT();
  const empty = contacts.length === 0 && !medical;
  return (
    <div className="flex flex-col gap-4">
      <HealthCallout medical={medical} />
      <MedicalDetails medical={medical} />
      {contacts.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="font-headline text-base font-bold text-ink">{t("Contacts")}</h3>
          <ul className="divide-y divide-line">
            {contacts.map((c) => (
              <ContactItem key={c.id} contact={c} />
            ))}
          </ul>
        </div>
      )}
      {empty && <p className="text-sm text-ink-muted">{t("No contacts or medical details recorded yet.")}</p>}
    </div>
  );
}
