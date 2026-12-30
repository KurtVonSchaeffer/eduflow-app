"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useCallback, useState, type ReactElement } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { deleteContact } from "@/features/learner-care/actions";
import type { Contact, Medical } from "@/features/learner-care/queries";
import { MAX_CONTACTS } from "@/features/learner-care/schemas";
import { ContactItem, HealthCallout, MedicalDetails } from "./CareDisplay";
import { ContactForm, MedicalForm } from "./CareForms";
import { useT } from "@/lib/i18n/client";

function ContactDialog({ studentId, contact, nextPriority, trigger }: { studentId: string; contact?: Contact; nextPriority: number; trigger: ReactElement }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <Dialog open={open} onOpenChange={setOpen} trigger={trigger} title={contact ? t("Edit contact") : t("Add a contact")}>
      <ContactForm studentId={studentId} contact={contact} nextPriority={nextPriority} onDone={close} />
    </Dialog>
  );
}

function MedicalDialog({ studentId, medical }: { studentId: string; medical: Medical | null }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <Dialog
      open={open}
      onOpenChange={setOpen}
      title={t("Medical details")}
      description={t("Only what the school needs to keep the learner safe.")}
      trigger={
        <Button variant="soft">
          <Pencil aria-hidden className="size-4" />
          {medical ? t("Edit medical details") : t("Add medical details")}
        </Button>
      }
    >
      <MedicalForm studentId={studentId} medical={medical} onDone={close} />
    </Dialog>
  );
}

/** Contacts and medical notes with edit forms (admins of the school and linked parents). */
export function LearnerCareEditor({ studentId, contacts, medical }: { studentId: string; contacts: Contact[]; medical: Medical | null }) {
  const t = useT();
  const full = contacts.length >= MAX_CONTACTS;
  const nextPriority = Math.min(contacts.length + 1, MAX_CONTACTS);
  const hasMedical = medical && Object.entries(medical).some(([k, v]) => k !== "updatedAt" && v !== "");
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <h3 className="font-headline text-base font-bold text-ink">{t("Medical")}</h3>
        <HealthCallout medical={medical} />
        <MedicalDetails medical={medical} />
        {!hasMedical && <p className="text-sm text-ink-muted">{t("No allergies, conditions or medication recorded.")}</p>}
        <div>
          <MedicalDialog studentId={studentId} medical={medical} />
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <h3 className="font-headline text-base font-bold text-ink">{t("Contacts")}</h3>
        {contacts.length === 0 ? (
          <p className="text-sm text-ink-muted">{t("No contacts yet. Add at least one person the school can call in an emergency.")}</p>
        ) : (
          <ul className="divide-y divide-line">
            {contacts.map((c) => (
              <ContactItem
                key={c.id}
                contact={c}
                actions={
                  <>
                    <ContactDialog
                      studentId={studentId}
                      contact={c}
                      nextPriority={nextPriority}
                      trigger={
                        <Button variant="ghost" aria-label={t("Edit {name}", { name: c.name })}>
                          <Pencil aria-hidden className="size-4" />
                          {t("Edit")}
                        </Button>
                      }
                    />
                    <ConfirmDialog
                      trigger={
                        <Button variant="ghost" className="text-danger" aria-label={t("Delete {name}", { name: c.name })}>
                          <Trash2 aria-hidden className="size-4" />
                          {t("Delete")}
                        </Button>
                      }
                      title={t("Delete this contact?")}
                      description={t("{name} will no longer be listed as a contact. This cannot be undone.", { name: c.name })}
                      confirmLabel={t("Yes, delete")}
                      tone="danger"
                      onConfirm={async () => {
                        const result = await deleteContact(studentId, c.id);
                        toast(result.ok ? { title: t("Contact deleted.") } : { title: t.message(result.error), tone: "danger" });
                      }}
                    />
                  </>
                }
              />
            ))}
          </ul>
        )}
        <div className="flex flex-col gap-1">
          <div>
            <ContactDialog
              studentId={studentId}
              nextPriority={nextPriority}
              trigger={
                <Button variant="soft" disabled={full}>
                  <Plus aria-hidden className="size-4" />
                  {t("Add contact")}
                </Button>
              }
            />
          </div>
          {full && <p className="text-xs text-ink-muted">{t("You can list up to {count} contacts. Delete one to add another.", { count: MAX_CONTACTS })}</p>}
        </div>
      </div>
    </div>
  );
}
