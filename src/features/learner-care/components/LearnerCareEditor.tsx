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

function ContactDialog({ studentId, contact, nextPriority, trigger }: { studentId: string; contact?: Contact; nextPriority: number; trigger: ReactElement }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <Dialog open={open} onOpenChange={setOpen} trigger={trigger} title={contact ? "Edit contact" : "Add a contact"}>
      <ContactForm studentId={studentId} contact={contact} nextPriority={nextPriority} onDone={close} />
    </Dialog>
  );
}

function MedicalDialog({ studentId, medical }: { studentId: string; medical: Medical | null }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <Dialog
      open={open}
      onOpenChange={setOpen}
      title="Medical details"
      description="Only what the school needs to keep the learner safe."
      trigger={
        <Button variant="soft">
          <Pencil aria-hidden className="size-4" />
          {medical ? "Edit medical details" : "Add medical details"}
        </Button>
      }
    >
      <MedicalForm studentId={studentId} medical={medical} onDone={close} />
    </Dialog>
  );
}

/** Contacts and medical notes with edit forms (admins of the school and linked parents). */
export function LearnerCareEditor({ studentId, contacts, medical }: { studentId: string; contacts: Contact[]; medical: Medical | null }) {
  const full = contacts.length >= MAX_CONTACTS;
  const nextPriority = Math.min(contacts.length + 1, MAX_CONTACTS);
  const hasMedical = medical && Object.entries(medical).some(([k, v]) => k !== "updatedAt" && v !== "");
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <h3 className="font-headline text-base font-bold text-ink">Medical</h3>
        <HealthCallout medical={medical} />
        <MedicalDetails medical={medical} />
        {!hasMedical && <p className="text-sm text-ink-muted">No allergies, conditions or medication recorded.</p>}
        <div>
          <MedicalDialog studentId={studentId} medical={medical} />
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <h3 className="font-headline text-base font-bold text-ink">Contacts</h3>
        {contacts.length === 0 ? (
          <p className="text-sm text-ink-muted">No contacts yet. Add at least one person the school can call in an emergency.</p>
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
                        <Button variant="ghost" aria-label={`Edit ${c.name}`}>
                          <Pencil aria-hidden className="size-4" />
                          Edit
                        </Button>
                      }
                    />
                    <ConfirmDialog
                      trigger={
                        <Button variant="ghost" className="text-danger" aria-label={`Delete ${c.name}`}>
                          <Trash2 aria-hidden className="size-4" />
                          Delete
                        </Button>
                      }
                      title="Delete this contact?"
                      description={`${c.name} will no longer be listed as a contact. This cannot be undone.`}
                      confirmLabel="Yes, delete"
                      tone="danger"
                      onConfirm={async () => {
                        const result = await deleteContact(studentId, c.id);
                        toast(result.ok ? { title: "Contact deleted." } : { title: result.error, tone: "danger" });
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
                  Add contact
                </Button>
              }
            />
          </div>
          {full && <p className="text-xs text-ink-muted">You can list up to {MAX_CONTACTS} contacts. Delete one to add another.</p>}
        </div>
      </div>
    </div>
  );
}
