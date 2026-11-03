"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, FormError, Input, Select } from "@/components/ui/field";
import { inviteStaff } from "@/features/staff/actions";

/** Invite a teacher or admin. `schoolId` is only sent by the super-admin school page; admins never send one. */
export function InviteStaffForm({ schoolId, defaultRole = "teacher" }: { schoolId?: string; defaultRole?: "teacher" | "admin" }) {
  const [state, formAction, pending] = useActionState(inviteStaff, null);
  const error = state && !state.ok ? (state.fieldErrors ? Object.values(state.fieldErrors)[0]?.[0] : undefined) ?? state.error : undefined;

  return (
    <Card title="Invite staff">
      <form id="invite-staff" action={formAction} className="flex flex-col gap-4">
        {schoolId && <input type="hidden" name="schoolId" value={schoolId} />}
        <div className="grid gap-4 md:grid-cols-3">
          <Field label="Full name">
            <Input id="invite-name" name="fullName" required autoComplete="off" />
          </Field>
          <Field label="Email">
            <Input id="invite-email" name="email" type="email" required autoComplete="off" />
          </Field>
          <Field label="Role">
            <Select id="invite-role" name="role" defaultValue={defaultRole}>
              <option value="teacher">Teacher</option>
              <option value="admin">Administrator</option>
            </Select>
          </Field>
        </div>
        <FormError message={error ?? undefined} />
        {state?.ok && <p role="status" className="text-sm font-semibold text-ink">Invitation sent to {state.data.email}.</p>}
        <Button type="submit" loading={pending} className="self-start">
          {pending ? "Sending…" : "Send invite"}
        </Button>
      </form>
    </Card>
  );
}
